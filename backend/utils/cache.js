// Lightweight in-memory TTL cache for high-read endpoints (products, settings, categories)
// Each worker maintains its own short-TTL cache (default 15s) and invalidates immediately on local writes.

const store = new Map()

export function getCache(key) {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    store.delete(key)
    return null
  }
  return entry.value
}

export function setCache(key, value, ttlMs = 15000) {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  })
}

export function invalidateCache(prefix = '') {
  if (!prefix) {
    store.clear()
    return
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key)
    }
  }
}
