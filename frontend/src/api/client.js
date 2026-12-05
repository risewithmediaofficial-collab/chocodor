const PRIMARY_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

function isLocalDevHost() {
  if (typeof window === 'undefined') return false
  const h = window.location.hostname || ''
  return h === 'localhost' || h === '127.0.0.1'
}

function getFallbackBaseUrl() {
  if (typeof window !== 'undefined' && isLocalDevHost()) {
    const protocol = window.location.protocol || 'http:'
    const hostname = window.location.hostname || 'localhost'
    return `${protocol}//${hostname}:5008/api`
  }
  return null
}

function getAuthToken(isAdmin = false) {
  return localStorage.getItem(isAdmin ? 'chocodor_admin_token' : 'chocodor_cust_token')
}

function handleUnauthorized(isAdmin, errorMsg) {
  if (typeof window === 'undefined') return

  if (isAdmin) {
    localStorage.removeItem('chocodor_admin_token')
    localStorage.removeItem('chocodor_admin_user')
    window.dispatchEvent(new CustomEvent('chocodor:admin-session-expired', { detail: { message: errorMsg } }))
    // If currently browsing inside the admin panel (except login), cleanly redirect to login with notification
    if (window.location.pathname.startsWith('/admin') && !window.location.pathname.includes('/admin/login')) {
      window.location.replace('/admin/login?expired=1')
    }
  } else {
    localStorage.removeItem('chocodor_cust_token')
    localStorage.removeItem('chocodor_cust_user')
    window.dispatchEvent(new CustomEvent('chocodor:customer-session-expired', { detail: { message: errorMsg } }))
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', body, isAdmin = false, headers = {} } = options

  const token = getAuthToken(isAdmin)
  const reqHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  }

  if (token) {
    reqHeaders['Authorization'] = `Bearer ${token}`
  }

  const config = {
    method,
    headers: reqHeaders,
  }

  if (body) {
    config.body = JSON.stringify(body)
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline — waiting for network connection')
  }

  // 1. Try Primary Nginx Proxy Endpoint (/api/...)
  try {
    const res = await fetch(`${PRIMARY_BASE_URL}${endpoint}`, config)
    if (res.ok) {
      return await res.json().catch(() => ({}))
    }

    // Parse backend JSON error message if available
    const data = await res.json().catch(() => ({}))

    // Handle 401 Unauthorized explicitly
    if (res.status === 401) {
      handleUnauthorized(isAdmin, data.error)
      throw new Error(data.error || 'Invalid or expired session')
    }

    // 2. If local dev proxy returned 502/503/504/404, retry on local backend port :5008
    const fallbackUrl = getFallbackBaseUrl()
    if (fallbackUrl && (res.status === 404 || res.status >= 500)) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(new Error('Fallback backend connection timed out')), 2500)

        const fallbackRes = await fetch(`${fallbackUrl}${endpoint}`, {
          ...config,
          signal: controller.signal,
        })
        clearTimeout(timeoutId)

        const fallbackData = await fallbackRes.json().catch(() => ({}))
        if (fallbackRes.ok) {
          return fallbackData
        }

        if (fallbackRes.status === 401) {
          handleUnauthorized(isAdmin, fallbackData.error)
          throw new Error(fallbackData.error || 'Invalid or expired session')
        }

        throw new Error(fallbackData.error || data.error || `Request failed with status ${fallbackRes.status}`)
      } catch (fallbackErr) {
        const reason = fallbackErr?.message && !fallbackErr.message.includes('aborted')
          ? fallbackErr.message
          : 'Backend server unreachable (check /api proxy or backend service)'
        throw new Error(data.error || `${reason} (primary /api returned ${res.status})`)
      }
    }

    throw new Error(data.error || `Request failed with status ${res.status}`)
  } catch (err) {
    // If it's an unauthorized or invalid session error, bubble up immediately
    if (err.message && (err.message.includes('expired') || err.message.includes('session') || err.message.includes('Admin authentication') || err.message.includes('401'))) {
      throw err
    }

    // If initial fetch connection threw network error on local dev, attempt direct backend fallback
    const fallbackUrl = getFallbackBaseUrl()
    if (fallbackUrl && (!err.message || (!err.message.includes('status') && !err.message.includes('already exists')))) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(new Error('Fallback backend connection timed out')), 2500)

        const fallbackRes = await fetch(`${fallbackUrl}${endpoint}`, {
          ...config,
          signal: controller.signal,
        })
        clearTimeout(timeoutId)

        const fallbackData = await fallbackRes.json().catch(() => ({}))
        if (fallbackRes.ok) {
          return fallbackData
        }

        if (fallbackRes.status === 401) {
          handleUnauthorized(isAdmin, fallbackData.error)
          throw new Error(fallbackData.error || 'Invalid or expired session')
        }

        throw new Error(fallbackData.error || `Request failed with status ${fallbackRes.status}`)
      } catch {
        throw err
      }
    }
    throw err
  }
}
