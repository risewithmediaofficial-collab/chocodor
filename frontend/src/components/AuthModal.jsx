import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import logoImg from '../assets/logo.jpg'

export default function AuthModal() {
  const { authModalOpen, authMode, setAuthMode, authReason, closeAuthModal, login, completeFirstLoginPasswordChange, register } = useAuth()
  useBodyScrollLock(authModalOpen)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [firstLoginChallenge, setFirstLoginChallenge] = useState(null) // { tempToken, currentPassword, customer }
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!authModalOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (firstLoginChallenge) {
        if (newPassword.length < 6) {
          throw new Error('New password must be at least 6 characters long')
        }
        if (newPassword !== confirmNewPassword) {
          throw new Error('New passwords do not match')
        }
        if (newPassword === firstLoginChallenge.currentPassword) {
          throw new Error('Please choose a new password different from your mobile number')
        }
        await completeFirstLoginPasswordChange({
          tempToken: firstLoginChallenge.tempToken,
          currentPassword: firstLoginChallenge.currentPassword,
          newPassword,
        })
        setFirstLoginChallenge(null)
        setNewPassword('')
        setConfirmNewPassword('')
      } else if (authMode === 'login') {
        const res = await login(mobile || email, password)
        if (res?.requiresPasswordChange) {
          setFirstLoginChallenge({
            tempToken: res.tempToken,
            currentPassword: password,
            customer: res.customer,
          })
        }
      } else {
        await register({ name, email, mobile, password })
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check details.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      <div className="auth-modal-backdrop">
        <motion.div
          className="auth-modal"
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="auth-modal__body" style={{ padding: '18px 16px' }}>
            {/* Clean Compact Header with Always-Visible Close Button */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <img
                  src={logoImg}
                  alt="Choco D'or"
                  style={{ width: '36px', height: '36px', borderRadius: '9px', objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '15px', color: 'var(--cocoa-dark)', lineHeight: 1.2 }}>
                    Choco D&apos;or
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {authMode === 'login' ? 'Sign In to Earn & Redeem' : 'Join & Earn Crown Points'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Close"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: '#F2F4F7',
                  color: '#101828',
                  border: '1px solid #EAECF0',
                  fontSize: '14px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            {/* Mode Switcher Tabs (hidden during forced first-time password change) */}
            {!firstLoginChallenge && (
              <div className="auth-modal__tabs" style={{ marginBottom: '12px' }}>
                <button
                  type="button"
                  className={`auth-modal__tab ${authMode === 'register' ? 'auth-modal__tab--active' : ''}`}
                  onClick={() => {
                    setError('')
                    setAuthMode('register')
                  }}
                >
                  ✨ Create Account
                </button>
                <button
                  type="button"
                  className={`auth-modal__tab ${authMode === 'login' ? 'auth-modal__tab--active' : ''}`}
                  onClick={() => {
                    setError('')
                    setAuthMode('login')
                  }}
                >
                  🔑 Sign In
                </button>
              </div>
            )}

            {firstLoginChallenge && (
              <div style={{ background: '#FBF3F5', border: '1px solid #E6C5CE', color: '#5B2333', padding: '10px 14px', borderRadius: '12px', fontSize: '12.5px', fontWeight: 700, marginBottom: '14px', lineHeight: 1.45 }}>
                🔐 First-Time Walk-In Login ({firstLoginChallenge.customer?.name || firstLoginChallenge.customer?.mobile}): Please set a new password before accessing your account.
              </div>
            )}

            {error && (
              <div
                style={{
                  background: 'rgba(186, 27, 27, 0.08)',
                  border: '1px solid rgba(186, 27, 27, 0.2)',
                  color: '#BA1B1B',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  marginBottom: '14px',
                  lineHeight: 1.4,
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {firstLoginChallenge ? (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      New Password * (Min 6 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="form-input"
                      style={{ background: '#FAF6F0' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Confirm New Password *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="form-input"
                      style={{ background: '#FAF6F0' }}
                    />
                  </div>
                </>
              ) : (
                <>
                  {authMode === 'register' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="form-input"
                        style={{ background: '#FAF6F0' }}
                      />
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {authMode === 'login' ? 'Email or Mobile Number *' : 'Email Address *'}
                    </label>
                    <input
                      type={authMode === 'login' ? 'text' : 'email'}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={authMode === 'login' ? 'Email or registered mobile' : 'you@example.com'}
                      className="form-input"
                      style={{ background: '#FAF6F0' }}
                    />
                  </div>

                  {authMode === 'register' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Mobile Number * (For Delivery &amp; Points)
                      </label>
                      <input
                        type="tel"
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="form-input"
                        style={{ background: '#FAF6F0' }}
                      />
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: 'var(--cocoa)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="form-input"
                      style={{ background: '#FAF6F0' }}
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="btn btn--gold btn--full"
                disabled={loading}
                style={{ marginTop: '8px', padding: '14px', fontSize: '14px', fontWeight: 800 }}
              >
                {loading
                  ? 'Please wait...'
                  : firstLoginChallenge
                  ? 'Save New Password & Continue →'
                  : authMode === 'login'
                  ? 'Sign In →'
                  : 'Create My Account & Add to Cart →'}
              </button>
            </form>

            <div style={{ marginTop: '16px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)' }}>
              {authMode === 'login' ? (
                <>
                  New to Choco D&apos;or?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('')
                      setAuthMode('register')
                    }}
                    style={{ fontWeight: 800, color: 'var(--cocoa-dark)', textDecoration: 'underline' }}
                  >
                    Create Account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError('')
                      setAuthMode('login')
                    }}
                    style={{ fontWeight: 800, color: 'var(--cocoa-dark)', textDecoration: 'underline' }}
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
