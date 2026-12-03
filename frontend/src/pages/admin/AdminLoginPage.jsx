import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAdminAuth } from '../../context/AdminAuthContext'
import logoImg from '../../assets/logo.jpg'

export default function AdminLoginPage({ portalMode = 'admin' }) {
  const { login } = useAdminAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isExpired = searchParams.get('expired') === '1'
  const isBiller = portalMode === 'biller'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await login(email.trim(), password)
      const user = res?.admin
      const perms = Array.isArray(user?.permissions) ? user.permissions : []
      const hasAll = user?.role === 'SUPER_ADMIN' || perms.includes('*')

      if (isBiller && (hasAll || perms.includes('pos'))) {
        navigate('/admin/pos')
      } else if (hasAll || perms.includes('dashboard')) {
        navigate('/admin/dashboard')
      } else if (perms.includes('pos')) {
        navigate('/admin/pos')
      } else if (perms.includes('kot')) {
        navigate('/admin/kot')
      } else if (perms.includes('orders')) {
        navigate('/admin/orders')
      } else {
        navigate('/admin/dashboard')
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8F9FB', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', padding: 'clamp(22px, 5vw, 32px)', borderRadius: '20px', boxShadow: '0 20px 50px rgba(16,24,40,0.08)', border: '1px solid #EAECF0' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <img
            src={logoImg}
            alt="Choco D'or"
            style={{ width: '64px', height: '64px', borderRadius: '14px', margin: '0 auto 12px', display: 'block', objectFit: 'cover', boxShadow: '0 6px 18px rgba(16,24,40,0.12)' }}
          />
          <h2 style={{ fontFamily: 'var(--font-body)', fontSize: '1.45rem', fontWeight: 800, color: '#101828', margin: 0 }}>
            {isBiller ? "Choco D'or Biller POS" : "Choco D'or Admin"}
          </h2>
          <p style={{ fontSize: '13px', color: '#667085', marginTop: '4px' }}>
            {isBiller ? 'Billing Counter & POS Terminal Login' : 'Krishnagiri Store Management & Admin Portal'}
          </p>
        </div>

        {isExpired && !error && (
          <div style={{ background: 'rgba(217, 119, 6, 0.1)', color: '#B45309', border: '1px solid rgba(217, 119, 6, 0.2)', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: 600, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>🔒</span>
            <span>Your session has expired or is invalid. Please sign in again.</span>
          </div>
        )}

        {error && (
          <div style={{ background: 'rgba(186, 27, 27, 0.1)', color: '#BA1B1B', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: 600, marginBottom: '16px' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">{isBiller ? 'Biller Email' : 'Admin Email'}</label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isBiller ? 'Enter biller email' : 'Enter admin email'}
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="form-input"
                style={{ paddingRight: '44px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#667085',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="pos-btn pos-btn--orange"
            style={{ marginTop: '8px', padding: '13px', width: '100%', fontSize: '14px' }}
          >
            {loading
              ? 'Authenticating...'
              : isBiller
              ? 'Sign In to Billing POS →'
              : 'Sign In to Admin Portal →'}
          </button>
        </form>
      </div>
    </div>
  )
}
