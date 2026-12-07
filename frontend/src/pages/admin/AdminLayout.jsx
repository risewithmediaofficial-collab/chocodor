import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { formatISTTime } from '../../utils/dateTime'
import {
  BadgePercent,
  BarChart3,
  Boxes,
  ChefHat,
  ChevronDown,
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
  RefreshCw,
  ScrollText,
  Settings,
  ShoppingCart,
  Users,
  UserCog,
  X,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { useAdminAuth } from '../../context/AdminAuthContext'
import logoImg from '../../assets/logo.jpg'

export default function AdminLayout() {
  const { admin, loading, logout } = useAdminAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [myAttendance, setMyAttendance] = useState(null)
  const [attLoading, setAttLoading] = useState(false)
  const [onlineOrderBadge, setOnlineOrderBadge] = useState(0)
  const [holdBillsBadge, setHoldBillsBadge] = useState(0)
  const [kotBadge, setKotBadge] = useState(0)
  const [heldBillsList, setHeldBillsList] = useState([])
  const [kotUnbilledList, setKotUnbilledList] = useState([])
  const [kotUnbilledModalOpen, setKotUnbilledModalOpen] = useState(false)
  const [readyKotsList, setReadyKotsList] = useState([])
  const [posCategories, setPosCategories] = useState([])
  const [posActiveCategory, setPosActiveCategory] = useState('ALL')
  const [posActiveBillId, setPosActiveBillId] = useState(null)
  const [kotModalOpen, setKotModalOpen] = useState(false)
  const [kotModalList, setKotModalList] = useState([])
  const [kotModalLoading, setKotModalLoading] = useState(false)
  const [kotModalFilter, setKotModalFilter] = useState('ACTIVE')
  const profileRef = useRef(null)
  const profileDropdownRef = useRef(null)
  const lastReadyKotIdsRef = useRef(new Set())
  const badgesInitializedRef = useRef(false)
  const location = useLocation()
  const navigate = useNavigate()

  const playReadyChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      ;[880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12)
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.12)
        gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + idx * 0.12 + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.24)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ctx.currentTime + idx * 0.12)
        osc.stop(ctx.currentTime + idx * 0.12 + 0.25)
      })
    } catch {
      // ignore autoplay blocks
    }
  }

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
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      if (typeof document !== 'undefined' && document.hidden) return
      apiRequest('/admin/nav-badges', { isAdmin: true })
        .then((res) => {
          if (typeof res?.onlineOrders === 'number') setOnlineOrderBadge(res.onlineOrders)
          if (typeof res?.holdBills === 'number') setHoldBillsBadge(res.holdBills)
          if (typeof res?.activeKots === 'number') setKotBadge(res.activeKots)
          const heldList = Array.isArray(res?.heldBillsList) ? res.heldBillsList : []
          const unbilledList = Array.isArray(res?.kotUnbilledList) ? res.kotUnbilledList : []
          const readyList = Array.isArray(res?.readyKotsList) ? res.readyKotsList : []
          setHeldBillsList(heldList)
          setKotUnbilledList(unbilledList)
          setReadyKotsList(readyList)

          const nextIds = new Set(readyList.map((k) => k.id))
          const hasNewReady = readyList.some((k) => !lastReadyKotIdsRef.current.has(k.id))
          if (badgesInitializedRef.current && hasNewReady) {
            playReadyChime()
          }
          if (readyList.length > 0) {
            window.dispatchEvent(new CustomEvent('chocodor:ready-kot-alert', { detail: { readyKots: readyList } }))
          } else if (lastReadyKotIdsRef.current.size > 0) {
            window.dispatchEvent(new CustomEvent('chocodor:ready-kot-alert', { detail: { readyKots: [] } }))
          }
          lastReadyKotIdsRef.current = nextIds
          badgesInitializedRef.current = true
        })
        .catch(() => {})
    }
    loadBadges()
    window.addEventListener('chocodor:refresh-nav-badges', loadBadges)
    const openKotUnbilledHandler = () => {
      loadBadges()
      setKotUnbilledModalOpen(true)
    }
    window.addEventListener('chocodor:open-kot-unbilled', openKotUnbilledHandler)
    const timer = setInterval(loadBadges, 10000)
    return () => {
      window.removeEventListener('chocodor:refresh-nav-badges', loadBadges)
      window.removeEventListener('chocodor:open-kot-unbilled', openKotUnbilledHandler)
      clearInterval(timer)
    }
  }, [admin, location.pathname])

  // Sync POS menu categories from AdminPOSPage into the left sidebar
  useEffect(() => {
    const onSync = (e) => {
      const detail = e?.detail || {}
      if (Array.isArray(detail.categories)) setPosCategories(detail.categories)
      if (detail.activeCategory !== undefined) setPosActiveCategory(detail.activeCategory)
    }
    const onActiveBill = (e) => {
      setPosActiveBillId(e?.detail?.orderId || null)
    }
    window.addEventListener('chocodor:pos-categories-sync', onSync)
    window.addEventListener('chocodor:pos-active-bill', onActiveBill)
    return () => {
      window.removeEventListener('chocodor:pos-categories-sync', onSync)
      window.removeEventListener('chocodor:pos-active-bill', onActiveBill)
    }
  }, [])

  // Auto-close profile menu on route change
  useEffect(() => {
    setProfileMenuOpen(false)
  }, [location.pathname])

  // Close profile module menu when clicking outside
  useEffect(() => {
    const onDocClick = (e) => {
      const insideTrigger = profileRef.current && profileRef.current.contains(e.target)
      const insideDropdown = profileDropdownRef.current && profileDropdownRef.current.contains(e.target)
      if (!insideTrigger && !insideDropdown) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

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

  const touchCatRef = useRef({ x: 0, y: 0, handledAt: 0 })

  const selectPosCategory = (slug) => {
    setPosActiveCategory(slug)
    window.dispatchEvent(new CustomEvent('chocodor:pos-select-category', { detail: { category: slug } }))
    setMobileMenuOpen(false)
  }

  const getCategoryTapProps = (slug) => ({
    onTouchStart: (e) => {
      const t = e.touches?.[0]
      if (t) touchCatRef.current = { ...touchCatRef.current, x: t.clientX, y: t.clientY }
    },
    onTouchEnd: (e) => {
      const t = e.changedTouches?.[0]
      if (!t) return
      const dx = Math.abs(t.clientX - touchCatRef.current.x)
      const dy = Math.abs(t.clientY - touchCatRef.current.y)
      if (dx < 10 && dy < 10) {
        touchCatRef.current.handledAt = Date.now()
        selectPosCategory(slug)
      }
    },
    onClick: () => {
      if (Date.now() - touchCatRef.current.handledAt < 450) return
      selectPosCategory(slug)
    },
  })

  const fetchKotModalList = async (showSpinner = false) => {
    if (showSpinner) setKotModalLoading(true)
    try {
      const data = await apiRequest('/kot', { isAdmin: true })
      setKotModalList(Array.isArray(data?.kots) ? data.kots : [])
    } catch (err) {
      console.error('KOT modal load error:', err)
    } finally {
      if (showSpinner) setKotModalLoading(false)
    }
  }

  const openKotModal = () => {
    setKotModalOpen(true)
    fetchKotModalList(true)
  }

  const updateKotStatusInModal = async (kotId, newStatus) => {
    try {
      await apiRequest(`/kot/${kotId}/status`, {
        method: 'PATCH',
        isAdmin: true,
        body: { status: newStatus },
      })
      await fetchKotModalList(false)
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
    } catch (err) {
      alert(`KOT update error: ${err.message}`)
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
    { key: 'online-orders', permission: 'orders', label: 'Online Orders', to: '/admin/online-orders', icon: Globe, group: 'main', badge: onlineOrderBadge, badgeColor: '#4F46E5' },
    { key: 'orders', label: 'Live Orders', to: '/admin/orders', icon: ClipboardList, group: 'main' },
    { key: 'kot', label: 'KOT Kitchen', to: '/admin/kot', icon: ChefHat, group: 'main', badge: kotBadge, badgeColor: '#5B2333' },
    { key: 'operations', label: 'Tables & Ops', to: '/admin/operations', icon: PanelsTopLeft, group: 'offering' },
    { key: 'stock', label: 'Stock & Inventory', to: '/admin/stock', icon: Boxes, group: 'offering' },
    { key: 'products', label: 'Products & Menu', to: '/admin/products', icon: BadgePercent, group: 'offering' },
    { key: 'customers', label: 'Customers', to: '/admin/customers', icon: Users, group: 'offering' },
    { key: 'royalty', label: 'Loyalty Ledger', to: '/admin/royalty', icon: ScrollText, group: 'backoffice' },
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
      {/* ─── MOBILE HEADER (< 1024px) ─── */}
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
          <strong>{isPosPage ? 'POS Billing' : currentItem.label}</strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {!isAdminUser && (
            <button
              type="button"
              onClick={handleSelfAttendance}
              disabled={attLoading}
              className="pos-action-pill"
              style={{
                padding: '4px 9px',
                fontSize: '11px',
                background: myAttendance?.check_in && !myAttendance?.check_out ? '#ECFDF3' : '#FBF3F5',
                borderColor: myAttendance?.check_in && !myAttendance?.check_out ? '#BBF7D0' : '#E6C5CE',
                color: myAttendance?.check_in && !myAttendance?.check_out ? '#15803D' : '#5B2333',
              }}
            >
              <Clock size={12} strokeWidth={2.2} />
              <span>
                {attLoading ? '...' : myAttendance?.check_out ? 'Out' : myAttendance?.check_in ? 'Check Out' : 'Check In'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="pos-action-pill"
            style={{ padding: '4px 9px', fontSize: '11px', fontWeight: 800 }}
          >
            {initials} ▾
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="admin-mobile-overlay no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ─── LEFT SIDEBAR: Menu Categories on POS | Module Nav on other pages ─── */}
      <aside className={`admin-sidebar no-print ${mobileMenuOpen ? 'admin-sidebar--open' : ''} ${isPosPage ? 'admin-sidebar--pos-cats' : ''}`}>
        <div className="admin-sidebar__brand">
          <img
            src={logoImg}
            alt="Choco D'or"
            style={{ width: '32px', height: '32px', borderRadius: '8px', objectFit: 'cover' }}
          />
          <div>
            <h2 style={{ fontFamily: 'var(--font-body)', fontSize: '1rem', fontWeight: 800, margin: 0, color: isPosPage ? '#FFFFFF' : '#101828', lineHeight: 1.2 }}>
              Choco D&apos;or
            </h2>
            <span style={{ fontSize: '10.5px', color: isPosPage ? 'rgba(255,255,255,0.72)' : '#667085', fontWeight: 600 }}>
              {isPosPage ? 'Menu Categories' : 'POS & Store'}
            </span>
          </div>
        </div>

        {isPosPage ? (
          <nav className="admin-sidebar__nav" aria-label="POS Menu Categories" style={{ gap: '4px', marginTop: '6px' }}>
            <button
              type="button"
              {...getCategoryTapProps('ALL')}
              className={`pos-sidebar-cat ${posActiveCategory === 'ALL' ? 'pos-sidebar-cat--active' : ''}`}
            >
              SHOW ALL
            </button>
            {posCategories.map((cat) => {
              const key = cat.slug || cat.id
              const active = posActiveCategory === key
              return (
                <button
                  key={cat.id}
                  type="button"
                  {...getCategoryTapProps(key)}
                  className={`pos-sidebar-cat ${active ? 'pos-sidebar-cat--active' : ''}`}
                >
                  {String(cat.name || '').toUpperCase()}
                </button>
              )
            })}
          </nav>
        ) : (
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
                              background: item.badgeColor || '#5B2333',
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
        )}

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

      {/* ─── MAIN SHELL ─── */}
      <div className="admin-main-shell">
        <header className="admin-topbar no-print">
          {/* Left: Clean Status / Quick Action Pills (No duplicate module tabs) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
            {!isPosPage && canAccess({ key: 'pos' }) && (
              <Link to="/admin/pos" className="pos-action-pill pos-action-pill--primary" style={{ padding: '6px 12px' }}>
                <ShoppingCart size={13} /> POS Billing
              </Link>
            )}
            <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#101828' }}>
              {isPosPage ? 'POS Billing' : currentItem.label}
            </span>
            {heldBillsList.length > 0 && canAccess({ key: 'pos' }) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', maxWidth: '100%', paddingBottom: '1px' }}>
                {heldBillsList.map((bill) => {
                  const tail = String(bill.order_number || '').split('-').pop()
                  const parsedTail = tail ? parseInt(tail, 10) : NaN
                  const shortNo = !Number.isNaN(parsedTail) ? String(parsedTail) : tail || bill.id.slice(-4)
                  const isSelected = posActiveBillId === bill.id
                  return (
                    <button
                      key={bill.id}
                      type="button"
                      className="pos-action-pill"
                      onClick={() => {
                        setPosActiveBillId(bill.id)
                        if (isPosPage) {
                          window.dispatchEvent(new CustomEvent('chocodor:pos-load-bill', { detail: { orderId: bill.id } }))
                        } else {
                          navigate(`/admin/pos?editOrderId=${encodeURIComponent(bill.id)}`)
                        }
                      }}
                      style={{
                        padding: '5px 10px',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        flexShrink: 0,
                        background: isSelected ? '#5B2333' : '#FBF3F5',
                        borderColor: isSelected ? '#441825' : '#E6C5CE',
                        color: isSelected ? '#FFFFFF' : '#5B2333',
                      }}
                      title={`${bill.customer_name || 'Walk-in'} • ₹${Math.round(Number(bill.total_amount || 0))}`}
                    >
                      #{shortNo}
                    </button>
                  )
                })}
              </div>
            )}
            {canAccess({ key: 'pos' }) && (
              <button
                type="button"
                className="pos-action-pill"
                onClick={() => setKotUnbilledModalOpen(true)}
                style={{
                  padding: '5px 10px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  flexShrink: 0,
                  background: kotUnbilledList.length > 0 ? '#FEF3C7' : '#FFFFFF',
                  borderColor: kotUnbilledList.length > 0 ? '#F59E0B' : '#E4E7EC',
                  color: kotUnbilledList.length > 0 ? '#92400E' : '#475467',
                }}
                title="Orders sent to KOT (including completed) waiting to be billed in POS"
              >
                🧾 KOT Unbilled ({kotUnbilledList.length}){kotUnbilledList.length > 0 && <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#D97706', display: 'inline-block', marginLeft: '4px' }} />}
              </button>
            )}
            {readyKotsList.length > 0 && canAccess({ key: 'kot' }) ? (
              <button
                type="button"
                onClick={openKotModal}
                className="pos-action-pill"
                style={{
                  padding: '5px 10px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  background: '#5B2333',
                  borderColor: '#441825',
                  color: '#FFFFFF',
                }}
              >
                👨‍🍳 KOT Ready ({readyKotsList.length})
              </button>
            ) : (
              kotBadge > 0 &&
              canAccess({ key: 'kot' }) && (
                <button
                  type="button"
                  onClick={openKotModal}
                  className="pos-action-pill"
                  style={{ padding: '5px 10px', fontSize: '11.5px', background: '#FBF3F5', borderColor: '#E6C5CE', color: '#5B2333' }}
                >
                  👨‍🍳 KOT ({kotBadge})
                </button>
              )
            )}
            {onlineOrderBadge > 0 && canAccess({ key: 'orders' }) && (
              <Link
                to="/admin/online-orders"
                className="pos-action-pill"
                style={{ padding: '5px 10px', fontSize: '11.5px', background: '#EEF2FF', borderColor: '#C7D2FE', color: '#4338CA' }}
              >
                🌐 Online ({onlineOrderBadge})
              </Link>
            )}
          </div>

          {/* Right: Self Attendance (Staff only) + Store + Profile Modules Dropdown */}
          <div className="admin-topbar__right" ref={profileRef} style={{ position: 'relative' }}>
            {!isAdminUser && (
              <button
                type="button"
                onClick={handleSelfAttendance}
                disabled={attLoading}
                className="pos-action-pill"
                style={{
                  padding: '6px 10px',
                  fontSize: '11.5px',
                  background: myAttendance?.check_in && !myAttendance?.check_out ? '#ECFDF3' : '#FBF3F5',
                  borderColor: myAttendance?.check_in && !myAttendance?.check_out ? '#BBF7D0' : '#E6C5CE',
                  color: myAttendance?.check_in && !myAttendance?.check_out ? '#15803D' : '#5B2333',
                }}
                title="Mark your daily Login / Logout Attendance"
              >
                <Clock size={12} strokeWidth={2.2} />
                <span>
                  {attLoading
                    ? 'Saving...'
                    : myAttendance?.check_out
                    ? 'Logged Out'
                    : myAttendance?.check_in
                    ? `Logout Attendance (${formatISTTime(myAttendance.check_in)})`
                    : 'Login Attendance'}
                </span>
              </button>
            )}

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
              onClick={() => setProfileMenuOpen((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 10px 4px 5px',
                borderRadius: '999px',
                background: profileMenuOpen ? '#FBF3F5' : '#F8F9FB',
                border: profileMenuOpen ? '1px solid #5B2333' : '1px solid #EAECF0',
                cursor: 'pointer',
              }}
              title="Click to open all modules & account"
            >
              <div className="admin-sidebar__avatar" style={{ width: '26px', height: '26px', fontSize: '11px' }}>{initials}</div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#101828', whiteSpace: 'nowrap' }}>{admin.name}</span>
              <ChevronDown size={13} color="#667085" />
            </button>
          </div>
        </header>

        {/* ─── PROFILE CLICK → MODULES MENU DROPDOWN ─── */}
        {profileMenuOpen && (
          <div
            ref={profileDropdownRef}
            className="no-print"
            style={{
              position: 'fixed',
              top: '56px',
              right: '16px',
              width: 'min(92vw, 310px)',
              maxHeight: '80vh',
              overflowY: 'auto',
              background: '#FFFFFF',
              border: '1px solid #EAECF0',
              borderRadius: '16px',
              boxShadow: '0 20px 48px rgba(16, 24, 40, 0.18)',
              padding: '12px',
              zIndex: 350,
            }}
          >
            <div style={{ padding: '6px 8px 10px', borderBottom: isPosPage ? '1px solid #F2F4F7' : 'none', marginBottom: isPosPage ? '8px' : 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#101828' }}>{admin.name}</div>
                <div style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>{admin.role?.replace(/_/g, ' ')}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false)
                  logout()
                }}
                style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                Logout
              </button>
            </div>

            {isPosPage && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '4px' }}>
                {visibleNavItems.map((item) => {
                  const Icon = item.icon
                  const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
                  return (
                    <button
                      key={`profile-nav-${item.key}`}
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        navigate(item.to)
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: active ? '#FBF3F5' : 'transparent',
                        color: active ? '#5B2333' : '#344054',
                        fontSize: '12.5px',
                        fontWeight: active ? 800 : 600,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <Icon size={15} />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {item.badge > 0 && (
                        <span style={{ background: item.badgeColor || '#5B2333', color: '#FFFFFF', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <main className={`admin-main ${isPosPage ? 'admin-main--pos' : ''}`}>
          {(heldBillsList.length > 0 || kotUnbilledList.length > 0 || readyKotsList.length > 0 || kotBadge > 0) && (
            <div className="admin-mobile-quickbar no-print">
              {heldBillsList.map((bill) => {
                const tail = String(bill.order_number || '').split('-').pop()
                const parsedTail = tail ? parseInt(tail, 10) : NaN
                const shortNo = !Number.isNaN(parsedTail) ? String(parsedTail) : tail || bill.id.slice(-4)
                const isSelected = posActiveBillId === bill.id
                return (
                  <button
                    key={`mob-${bill.id}`}
                    type="button"
                    className="pos-action-pill"
                    onClick={() => {
                      setPosActiveBillId(bill.id)
                      if (isPosPage) {
                        window.dispatchEvent(new CustomEvent('chocodor:pos-load-bill', { detail: { orderId: bill.id } }))
                      } else {
                        navigate(`/admin/pos?editOrderId=${encodeURIComponent(bill.id)}`)
                      }
                    }}
                    style={{
                      padding: '5px 10px',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      flexShrink: 0,
                      background: isSelected ? '#5B2333' : '#FBF3F5',
                      borderColor: isSelected ? '#441825' : '#E6C5CE',
                      color: isSelected ? '#FFFFFF' : '#5B2333',
                    }}
                  >
                    #{shortNo}
                  </button>
                )
              })}
              {canAccess({ key: 'pos' }) && (
                <button
                  type="button"
                  onClick={() => setKotUnbilledModalOpen(true)}
                  className="pos-action-pill"
                  style={{
                    padding: '5px 10px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    flexShrink: 0,
                    background: kotUnbilledList.length > 0 ? '#FEF3C7' : '#FFFFFF',
                    borderColor: kotUnbilledList.length > 0 ? '#F59E0B' : '#E4E7EC',
                    color: kotUnbilledList.length > 0 ? '#92400E' : '#475467',
                  }}
                >
                  🧾 KOT Unbilled ({kotUnbilledList.length}){kotUnbilledList.length > 0 && <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#D97706', display: 'inline-block', marginLeft: '4px' }} />}
                </button>
              )}
              {readyKotsList.length > 0 && canAccess({ key: 'kot' }) ? (
                <button
                  type="button"
                  onClick={openKotModal}
                  className="pos-action-pill"
                  style={{
                    padding: '5px 10px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    flexShrink: 0,
                    background: '#5B2333',
                    borderColor: '#441825',
                    color: '#FFFFFF',
                  }}
                >
                  👨‍🍳 KOT Ready ({readyKotsList.length})
                </button>
              ) : (
                kotBadge > 0 &&
                canAccess({ key: 'kot' }) && (
                  <button
                    type="button"
                    onClick={openKotModal}
                    className="pos-action-pill"
                    style={{
                      padding: '5px 10px',
                      fontSize: '11.5px',
                      flexShrink: 0,
                      background: '#FBF3F5',
                      borderColor: '#E6C5CE',
                      color: '#5B2333',
                    }}
                  >
                    👨‍🍳 KOT ({kotBadge})
                  </button>
                )
              )}
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* KOT Bills Popup Modal (Stays on current page, closes only via Close button) */}
      {kotModalOpen && (
        <div className="pos-pay-overlay">
          <div className="pos-pay-modal" style={{ maxWidth: '720px', maxHeight: '86vh', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#101828' }}>
                  👨‍🍳 KOT Kitchen Bills
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#667085' }}>
                  Manage kitchen tickets or open a bill directly in POS cart
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="pos-action-pill"
                  onClick={() => fetchKotModalList(true)}
                  style={{ padding: '6px 10px', fontSize: '11.5px' }}
                >
                  <RefreshCw size={12} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setKotModalOpen(false)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: '1px solid #EAECF0',
                    background: '#F9FAFB',
                    color: '#344054',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  aria-label="Close KOT popup"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['ACTIVE', 'NEW', 'PREPARING', 'READY', 'COMPLETED'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setKotModalFilter(tab)}
                  className={`pos-action-pill ${kotModalFilter === tab ? 'pos-action-pill--primary' : ''}`}
                  style={{ padding: '5px 11px', fontSize: '11.5px' }}
                >
                  {tab === 'ACTIVE' ? 'Active' : tab}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', gap: '10px', paddingRight: '2px' }}>
              {kotModalLoading ? (
                <div style={{ padding: '32px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>
                  Loading KOT bills...
                </div>
              ) : (
                (() => {
                  const filteredKots = kotModalList.filter((k) => {
                    if (kotModalFilter === 'ACTIVE') return !['COMPLETED', 'CANCELLED'].includes(k.status)
                    return k.status === kotModalFilter
                  })
                  if (filteredKots.length === 0) {
                    return (
                      <div style={{ padding: '32px', textAlign: 'center', color: '#667085', fontSize: '13px', background: '#F9FAFB', borderRadius: '12px', border: '1px dashed #D0D5DD' }}>
                        No KOT tickets in this tab.
                      </div>
                    )
                  }
                  return filteredKots.map((kot) => {
                    const tail = String(kot.order_number || '').split('-').pop()
                    const parsedTail = tail ? parseInt(tail, 10) : NaN
                    const shortNo = !Number.isNaN(parsedTail) ? String(parsedTail) : tail || kot.kot_number
                    return (
                      <div
                        key={kot.id}
                        style={{
                          border: '1px solid #EAECF0',
                          borderRadius: '12px',
                          padding: '12px 14px',
                          background: kot.status === 'READY' ? '#FBF3F5' : '#FFFFFF',
                          display: 'grid',
                          gap: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '13.5px', color: '#101828' }}>
                              #{shortNo} • {kot.kot_number}
                            </strong>
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#F2F4F7', color: '#344054' }}>
                              {kot.order_type || 'DINE_IN'}
                            </span>
                            <span style={{ fontSize: '12px', color: '#475467' }}>
                              {kot.customer_name || 'Walk-in Guest'}
                            </span>
                          </div>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: kot.status === 'READY' ? '#5B2333' : kot.status === 'PREPARING' ? '#FEF3C7' : kot.status === 'COMPLETED' ? '#ECFDF3' : '#EEF2FF',
                              color: kot.status === 'READY' ? '#FFFFFF' : kot.status === 'PREPARING' ? '#B45309' : kot.status === 'COMPLETED' ? '#15803D' : '#4338CA',
                            }}
                          >
                            {kot.status}
                          </span>
                        </div>

                        <div style={{ fontSize: '12px', color: '#344054', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {(kot.items || []).map((it, idx) => (
                            <span key={`${kot.id}-it-${idx}`} style={{ background: '#F8FAFC', border: '1px solid #EAECF0', padding: '3px 8px', borderRadius: '8px', fontWeight: 600 }}>
                              {it.product_name || it.name} × {it.quantity}
                            </span>
                          ))}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {kot.status === 'NEW' && (
                              <button
                                type="button"
                                className="pos-action-pill"
                                style={{ padding: '5px 10px', fontSize: '11.5px', background: '#FEF3C7', borderColor: '#FDE68A', color: '#B45309' }}
                                onClick={() => updateKotStatusInModal(kot.id, 'PREPARING')}
                              >
                                Mark Preparing
                              </button>
                            )}
                            {['NEW', 'PREPARING'].includes(kot.status) && (
                              <button
                                type="button"
                                className="pos-action-pill pos-action-pill--primary"
                                style={{ padding: '5px 10px', fontSize: '11.5px' }}
                                onClick={() => updateKotStatusInModal(kot.id, 'READY')}
                              >
                                Mark Ready
                              </button>
                            )}
                            {['NEW', 'PREPARING', 'READY'].includes(kot.status) && (
                              <button
                                type="button"
                                className="pos-action-pill"
                                style={{ padding: '5px 10px', fontSize: '11.5px', background: '#ECFDF3', borderColor: '#BBF7D0', color: '#15803D' }}
                                onClick={() => updateKotStatusInModal(kot.id, 'COMPLETED')}
                              >
                                Mark Completed
                              </button>
                            )}
                          </div>

                          {kot.order_id && canAccess({ key: 'pos' }) && (
                            <button
                              type="button"
                              className="pos-action-pill"
                              style={{ padding: '5px 11px', fontSize: '11.5px', fontWeight: 800, background: '#0F172A', borderColor: '#0F172A', color: '#FFFFFF' }}
                              onClick={() => {
                                setKotModalOpen(false)
                                setPosActiveBillId(kot.order_id)
                                if (isPosPage) {
                                  window.dispatchEvent(new CustomEvent('chocodor:pos-load-bill', { detail: { orderId: kot.order_id } }))
                                } else {
                                  navigate(`/admin/pos?editOrderId=${encodeURIComponent(kot.order_id)}`)
                                }
                              }}
                            >
                              Open in POS Cart
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* KOT Unbilled Online Orders Modal */}
      {kotUnbilledModalOpen && (
        <div
          className="pos-pay-overlay"
          style={{ zIndex: 1300 }}
          onClick={() => setKotUnbilledModalOpen(false)}
        >
          <div
            className="pos-pay-modal"
            style={{ maxWidth: '640px', width: '95vw' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                  🧾 KOT Unbilled Orders ({kotUnbilledList.length})
                </h3>
                <div style={{ fontSize: '12px', color: '#667085' }}>
                  Orders sent to KOT / marked completed that are still pending bill payment
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKotUnbilledModalOpen(false)}
                style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {kotUnbilledList.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>
                All KOT orders are billed!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '64vh', overflowY: 'auto' }}>
                {kotUnbilledList.map((ord) => (
                  <div
                    key={ord.id}
                    style={{
                      border: '1.5px solid #FDE68A',
                      background: '#FFFBEB',
                      borderRadius: '14px',
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13.5px', color: '#101828' }}>{ord.order_number}</strong>
                        {ord.kot_number && (
                          <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: '#FBF3F5', color: '#5B2333', border: '1px solid #E6C5CE' }}>
                            KOT #{ord.kot_number}
                          </span>
                        )}
                        <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: ord.status === 'COMPLETED' ? '#ECFDF3' : '#FEF3C7', color: ord.status === 'COMPLETED' ? '#15803D' : '#B45309' }}>
                          {ord.status}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#4F46E5' }}>
                          {ord.order_source === 'ONLINE' ? '🌐 Online • ' : ''}{ord.order_type === 'PICKUP' ? 'Parcel' : ord.order_type}{ord.table_or_token_no ? ` (${ord.table_or_token_no})` : ''}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475467', marginTop: '3px' }}>
                        {ord.customer_name || 'Customer'}{ord.customer_mobile ? ` (${ord.customer_mobile})` : ''} &bull;{' '}
                        <strong style={{ color: '#101828' }}>₹{Math.round(Number(ord.total_amount || 0))}</strong>{' '}
                        <span style={{ color: '#B45309', fontWeight: 700 }}>(UNBILLED)</span>
                      </div>
                      {Array.isArray(ord.items) && ord.items.length > 0 && (
                        <div style={{ fontSize: '11.5px', color: '#667085', marginTop: '3px' }}>
                          {ord.items.map((it) => `${it.quantity}× ${it.product_name_snapshot}`).join(', ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      className="pos-action-pill pos-action-pill--primary"
                      style={{ padding: '7px 13px', fontSize: '12px', fontWeight: 800, flexShrink: 0 }}
                      onClick={() => {
                        setKotUnbilledModalOpen(false)
                        setPosActiveBillId(ord.id)
                        if (isPosPage) {
                          window.dispatchEvent(new CustomEvent('chocodor:pos-load-bill', { detail: { orderId: ord.id } }))
                        } else {
                          navigate(`/admin/pos?editOrderId=${encodeURIComponent(ord.id)}`)
                        }
                      }}
                    >
                      Load in POS &amp; Bill
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
