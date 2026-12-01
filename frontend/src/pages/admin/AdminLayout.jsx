import { useState, useEffect } from 'react'
import { Link, NavLink, Outlet, Navigate, useLocation } from 'react-router-dom'
import {
  BadgePercent,
  BarChart3,
  Boxes,
  ChefHat,
  ClipboardList,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Gift,
  Globe,
  LayoutDashboard,
  LogOut,
  PanelsTopLeft,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  Users,
  UserCog,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { useAdminAuth } from '../../context/AdminAuthContext'
import logoImg from '../../assets/logo.jpg'

export default function AdminLayout() {
  const { admin, loading, logout } = useAdminAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [myAttendance, setMyAttendance] = useState(null)
  const [attLoading, setAttLoading] = useState(false)
  const [onlineOrderBadge, setOnlineOrderBadge] = useState(0)
  const [holdBillsBadge, setHoldBillsBadge] = useState(0)
  const [kotBadge, setKotBadge] = useState(0)
  const location = useLocation()

  const isAdminUser = admin?.role === 'SUPER_ADMIN' || admin?.role === 'ADMIN'

  useEffect(() => {
    if (!admin || isAdminUser) return
    apiRequest('/admin/staff/me/attendance', { isAdmin: true })
      .then((res) => setMyAttendance(res?.attendance || null))
      .catch(() => {})
  }, [admin, isAdminUser])

  useEffect(() => {
    if (!admin) return
    const loadBadges = () => {
      apiRequest('/admin/nav-badges', { isAdmin: true })
        .then((res) => {
          if (typeof res?.onlineOrders === 'number') setOnlineOrderBadge(res.onlineOrders)
          if (typeof res?.holdBills === 'number') setHoldBillsBadge(res.holdBills)
          if (typeof res?.activeKots === 'number') setKotBadge(res.activeKots)
        })
        .catch(() => {})
    }
    loadBadges()
    window.addEventListener('chocodor:refresh-nav-badges', loadBadges)
    const timer = setInterval(loadBadges, 15000)
    return () => {
      window.removeEventListener('chocodor:refresh-nav-badges', loadBadges)
      clearInterval(timer)
    }
  }, [admin, location.pathname])

  const handleSelfAttendance = async () => {
    if (attLoading) return
    const action = myAttendance?.check_in && !myAttendance?.check_out ? 'CHECK_OUT' : 'CHECK_IN'
    try {
      setAttLoading(true)
      await apiRequest('/admin/staff/me/attendance', {
        method: 'POST',
        isAdmin: true,
        body: { action, status: 'PRESENT' },
      })
      const res = await apiRequest('/admin/staff/me/attendance', { isAdmin: true })
      setMyAttendance(res?.attendance || null)
    } catch (err) {
      alert(err.message)
    } finally {
      setAttLoading(false)
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="pulse-indicator" style={{ width: '18px', height: '18px' }} />
      </div>
    )
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />
  }

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, group: 'main' },
    { key: 'pos', label: 'POS / Billing', to: '/admin/pos', icon: ShoppingCart, group: 'main' },
    { key: 'bills', permission: 'orders', label: 'Bills', to: '/admin/bills', icon: FileSpreadsheet, group: 'main' },
    { key: 'hold-bills', label: 'Hold Bills', to: '/admin/hold-bills', icon: ReceiptText, group: 'main', badge: holdBillsBadge, badgeColor: '#D97706' },
    { key: 'online-orders', permission: 'orders', label: 'Online Orders', to: '/admin/online-orders', icon: Globe, group: 'main', badge: onlineOrderBadge, badgeColor: '#4F46E5' },
    { key: 'orders', label: 'Live Orders', to: '/admin/orders', icon: ClipboardList, group: 'main' },
    { key: 'kot', label: 'KOT Kitchen', to: '/admin/kot', icon: ChefHat, group: 'main', badge: kotBadge, badgeColor: '#FF6B00' },
    { key: 'operations', label: 'Tables & Ops', to: '/admin/operations', icon: PanelsTopLeft, group: 'offering' },
    { key: 'stock', label: 'Stock & Inventory', to: '/admin/stock', icon: Boxes, group: 'offering' },
    { key: 'products', label: 'Products & Menu', to: '/admin/products', icon: BadgePercent, group: 'offering' },
    { key: 'customers', label: 'Customers', to: '/admin/customers', icon: Users, group: 'offering' },
    { key: 'royalty', label: 'Royalty Ledger', to: '/admin/royalty', icon: ScrollText, group: 'backoffice' },
    { key: 'rewards', label: 'Rewards Manager', to: '/admin/rewards', icon: Gift, group: 'backoffice' },
    { key: 'reports', label: 'Reports', to: '/admin/reports', icon: BarChart3, group: 'backoffice' },
    { key: 'staff', label: 'Staff & Users', to: '/admin/staff', icon: UserCog, group: 'backoffice' },
    { key: 'settings', label: 'Settings', to: '/admin/settings', icon: Settings, group: 'backoffice' },
  ]

  const canAccess = (item) => {
    const permKey = item.permission || item.key
    return admin.role === 'SUPER_ADMIN' || admin.permissions?.includes('*') || admin.permissions?.includes(permKey)
  }
  const visibleNavItems = navItems.filter(canAccess)
  const defaultAllowedRoute = visibleNavItems[0]?.to || '/admin/dashboard'
  const currentItem = navItems.find((n) => location.pathname === n.to || location.pathname.startsWith(`${n.to}/`)) || visibleNavItems[0] || navItems[0]
  const currentAllowed = visibleNavItems.length === 0 ? true : canAccess(currentItem)
  const isPosPage = location.pathname.startsWith('/admin/pos')
  const initials = (admin.name || 'CD').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

  if (!currentAllowed && location.pathname !== defaultAllowedRoute) {
    return <Navigate to={defaultAllowedRoute} replace />
  }

  return (
    <div className="admin-container">
      <header className="admin-mobile-header no-print">
        <button
          type="button"
          className="admin-mobile-hamburger"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation"
        >
          <span className="admin-mobile-hamburger__line" />
          <span className="admin-mobile-hamburger__line" />
          <span className="admin-mobile-hamburger__line" />
        </button>

        <div className="admin-mobile-header__title">
          <img
            src={logoImg}
            alt="Choco D'or"
            style={{ width: '26px', height: '26px', borderRadius: '6px', objectFit: 'cover' }}
          />
          <strong>{currentItem.label}</strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {!isAdminUser && (
            <button
              type="button"
              onClick={handleSelfAttendance}
              disabled={attLoading}
              className="pos-action-pill"
              style={{
                padding: '4px 9px',
                fontSize: '11px',
                background: myAttendance?.check_in && !myAttendance?.check_out ? '#ECFDF3' : '#FFF7F2',
                borderColor: myAttendance?.check_in && !myAttendance?.check_out ? '#BBF7D0' : '#FED7AA',
                color: myAttendance?.check_in && !myAttendance?.check_out ? '#15803D' : '#C2410C',
              }}
            >
              <Clock size={12} strokeWidth={2.2} />
              <span>
                {attLoading
                  ? '...'
                  : myAttendance?.check_out
                  ? 'Out'
                  : myAttendance?.check_in
                  ? 'Check Out'
                  : 'Check In'}
              </span>
            </button>
          )}
          <Link
            to="/"
            target="_blank"
            className="btn btn--outline btn--sm"
            style={{ padding: '4px 10px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            Store <ExternalLink size={13} strokeWidth={2.2} />
          </Link>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="admin-mobile-overlay no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`admin-sidebar no-print ${mobileMenuOpen ? 'admin-sidebar--open' : ''}`}>
        <div className="admin-sidebar__brand">
          <img
            src={logoImg}
            alt="Choco D'or"
            style={{ width: '34px', height: '34px', borderRadius: '9px', objectFit: 'cover' }}
          />
          <div>
            <h2 style={{ fontFamily: 'var(--font-body)', fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#101828', lineHeight: 1.2 }}>
              Choco D&apos;or
            </h2>
            <span style={{ fontSize: '10.5px', color: '#667085', fontWeight: 600 }}>
              POS &amp; Store
            </span>
          </div>
        </div>

        <nav className="admin-sidebar__nav">
          {[
            { id: 'main', label: null },
            { id: 'offering', label: 'Catalog & Floor' },
            { id: 'backoffice', label: 'Back Office' },
          ].map((section) => {
            const groupItems = visibleNavItems.filter((item) => item.group === section.id)
            if (groupItems.length === 0) return null
            return (
              <div key={section.id}>
                {section.label && <div className="admin-nav-group-label">{section.label}</div>}
                {groupItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `admin-nav-item ${isActive ? 'admin-nav-item--active' : ''}`
                      }
                    >
                      <span className="admin-nav-item__icon" aria-hidden="true">
                        <Icon size={17} strokeWidth={2.1} />
                      </span>
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {item.badge > 0 && (
                        <span
                          style={{
                            background: item.badgeColor || '#FF6B00',
                            color: '#FFFFFF',
                            fontSize: '10.5px',
                            fontWeight: 800,
                            minWidth: '20px',
                            height: '20px',
                            padding: '0 6px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: 1,
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            )
          })}
        </nav>

        <div className="admin-sidebar__footer">
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link
              to="/"
              target="_blank"
              className="pos-action-pill"
              style={{ flex: 1, justifyContent: 'center', fontSize: '11.5px', padding: '7px 10px' }}
            >
              Store <ExternalLink size={12} strokeWidth={2.2} />
            </Link>
            <button
              type="button"
              className="pos-action-pill"
              style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626', padding: '7px 12px', fontSize: '11.5px' }}
              onClick={logout}
            >
              <LogOut size={12} strokeWidth={2.2} /> Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main-shell">
        <header className="admin-topbar no-print">
          <nav className="admin-topbar__nav" aria-label="Quick module navigation">
            {visibleNavItems.slice(0, 7).map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={`top-${item.key}`}
                  to={item.to}
                  className={({ isActive }) =>
                    `admin-topbar__tab ${isActive ? 'admin-topbar__tab--active' : ''}`
                  }
                >
                  <Icon size={14} strokeWidth={2.2} />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      style={{
                        background: item.badgeColor || '#FF6B00',
                        color: '#FFFFFF',
                        fontSize: '10px',
                        fontWeight: 800,
                        minWidth: '18px',
                        height: '18px',
                        padding: '0 5px',
                        borderRadius: '999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        lineHeight: 1,
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </nav>

          <div className="admin-topbar__right">
            {!isAdminUser && (
              <button
                type="button"
                onClick={handleSelfAttendance}
                disabled={attLoading}
                className="pos-action-pill"
                style={{
                  padding: '6px 10px',
                  fontSize: '11.5px',
                  background: myAttendance?.check_in && !myAttendance?.check_out ? '#ECFDF3' : '#FFF7F2',
                  borderColor: myAttendance?.check_in && !myAttendance?.check_out ? '#BBF7D0' : '#FED7AA',
                  color: myAttendance?.check_in && !myAttendance?.check_out ? '#15803D' : '#C2410C',
                }}
                title="Mark your daily Check-In / Check-Out"
              >
                <Clock size={12} strokeWidth={2.2} />
                <span>
                  {attLoading
                    ? 'Saving...'
                    : myAttendance?.check_out
                    ? 'Logged Out (Attendance)'
                    : myAttendance?.check_in
                    ? `Logout Attendance (${new Date(myAttendance.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                    : 'Login Attendance'}
                </span>
              </button>
            )}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 10px 4px 5px', borderRadius: '999px', background: '#F8F9FB', border: '1px solid #EAECF0' }}>
              <div className="admin-sidebar__avatar" style={{ width: '26px', height: '26px', fontSize: '11px' }}>{initials}</div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#101828', whiteSpace: 'nowrap' }}>{admin.name}</span>
            </div>
            <Link
              to="/"
              target="_blank"
              className="pos-action-pill"
              style={{ padding: '6px 10px', fontSize: '11.5px' }}
            >
              Store <ExternalLink size={12} strokeWidth={2.2} />
            </Link>
            <button
              type="button"
              className="pos-action-pill"
              style={{ background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626', padding: '6px 10px', fontSize: '11.5px' }}
              onClick={logout}
            >
              <LogOut size={12} strokeWidth={2.2} /> Logout
            </button>
          </div>
        </header>

        <main className={`admin-main ${isPosPage ? 'admin-main--pos' : ''}`}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
