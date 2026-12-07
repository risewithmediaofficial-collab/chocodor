import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { apiRequest } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { formatPrice } from '../../data/content'
import { formatISTTime } from '../../utils/dateTime'
import InvoiceModal from '../../components/InvoiceModal'
import ConfirmModal from '../../components/ConfirmModal'
import DateRangeFilter from '../../components/admin/DateRangeFilter'

function getTodayIst() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0]
}

export default function AdminOrdersPage({ defaultSource = '' }) {
  const { admin } = useAuth()
  const isBiller = admin?.role === 'BILLING_STAFF'
  const [orders, setOrders] = useState([])
  const [confirmOrder, setConfirmOrder] = useState(null)
  const [deletingOrder, setDeletingOrder] = useState(false)
  const [rejectOrderTarget, setRejectOrderTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectSubmitting, setRejectSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sourceFilter, setSourceFilter] = useState(defaultSource) // '' | 'ONLINE' | 'OFFLINE'
  const [fromDate, setFromDate] = useState(() => (isBiller ? getTodayIst() : ''))
  const [toDate, setToDate] = useState(() => (isBiller ? getTodayIst() : ''))
  const [newOrderAlert, setNewOrderAlert] = useState(null)
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState(null)

  // 30-second polling state
  const [countdown, setCountdown] = useState(30)
  const [lastUpdated, setLastUpdated] = useState(new Date())
  const lastOrderCountRef = useRef(0)

  const fetchOrders = useCallback(async (isBackground = false) => {
    try {
      if (!isBackground) setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (sourceFilter) params.append('source', sourceFilter)
      if (search) params.append('search', search)
      if (fromDate) params.append('fromDate', fromDate)
      if (toDate) params.append('toDate', toDate)

      const data = await apiRequest(`/admin/orders?${params.toString()}`, { isAdmin: true })
      const fetchedOrders = data.orders || []

      // Check if new orders arrived during polling
      if (lastOrderCountRef.current > 0 && fetchedOrders.length > lastOrderCountRef.current) {
        const newest = fetchedOrders[0]
        setNewOrderAlert(newest)
        // Play notification sound
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)()
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.frequency.value = 587.33 // D5
          gain.gain.setValueAtTime(0.2, ctx.currentTime)
          osc.start()
          osc.stop(ctx.currentTime + 0.35)
        } catch {
          // ignore audio failure
        }
      }

      lastOrderCountRef.current = fetchedOrders.length
      setOrders(fetchedOrders)
      setLastUpdated(new Date())
      setCountdown(30)
    } catch (err) {
      console.error('Failed to poll orders:', err)
      if (!isBackground) setError(err.message || 'Failed to load orders')
    } finally {
      if (!isBackground) setLoading(false)
    }
  }, [statusFilter, sourceFilter, search, fromDate, toDate])

  // Sync source filter when navigating between /admin/online-orders and /admin/orders
  useEffect(() => {
    setSourceFilter(defaultSource)
  }, [defaultSource])

  // Initial load & filter change
  useEffect(() => {
    fetchOrders(false)
  }, [fetchOrders])

  // 30-second interval polling + countdown ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchOrders(true)
          return 30
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [fetchOrders])

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        isAdmin: true,
        body: { status: newStatus },
      })
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
      fetchOrders(true)
    } catch (err) {
      alert(`Error updating order status: ${err.message}`)
    }
  }

  const openRejectModal = (ord) => {
    setRejectOrderTarget(ord)
    setRejectReason('')
  }

  const submitRejectOrder = async (e) => {
    e?.preventDefault()
    if (!rejectOrderTarget) return
    const cleanReason = rejectReason.trim()
    if (!cleanReason) {
      alert('Please enter a reason for rejecting this order.')
      return
    }
    try {
      setRejectSubmitting(true)
      await apiRequest(`/admin/orders/${rejectOrderTarget.id}/status`, {
        method: 'PATCH',
        isAdmin: true,
        body: { status: 'CANCELLED', rejectionReason: cleanReason },
      })
      setRejectOrderTarget(null)
      setRejectReason('')
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
      fetchOrders(true)
    } catch (err) {
      alert(`Failed to reject order: ${err.message}`)
    } finally {
      setRejectSubmitting(false)
    }
  }

  const handleDeleteOrder = (order) => {
    setConfirmOrder(order)
  }

  const executeDeleteOrder = async () => {
    if (!confirmOrder) return
    try {
      setDeletingOrder(true)
      await apiRequest(`/admin/orders/${confirmOrder.id || confirmOrder.order_number}`, {
        method: 'DELETE',
        isAdmin: true,
      })
      setConfirmOrder(null)
      fetchOrders(true)
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeletingOrder(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', gap: '14px' }}>
      
      {/* ─── STATIC TOP CONTROLS ─── */}
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Top Header & 30s Polling Monitor */}
        <div className="pos-topbar">
          <div>
            <h1 className="pos-topbar__title">
              {sourceFilter === 'ONLINE' ? 'Online Web Orders' : 'Live Orders Management'}
            </h1>
            <div className="pos-topbar__crumb">
              {sourceFilter === 'ONLINE'
                ? 'Dashboard • Customer Web Store Orders (Accept & Send to KOT)'
                : 'Dashboard • Kitchen & Delivery Workflow'}
            </div>
          </div>

          <div className="pos-topbar__actions">
            <div className="pos-action-pill" style={{ cursor: 'default' }}>
              <span className="pulse-indicator" />
              <span>Polling: {countdown}s</span>
            </div>
            <button
              type="button"
              className="pos-action-pill"
              onClick={() => fetchOrders(true)}
            >
              ↻ Refresh
            </button>
          </div>
        </div>

        {error && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>⚠️ {error}</span>
            <button type="button" className="pos-action-pill" onClick={() => fetchOrders(false)}>Retry</button>
          </div>
        )}

        {/* Date-to-Date Range Filter (Hidden for Biller: Today's Orders Only) */}
        {!isBiller ? (
          <DateRangeFilter
            fromDate={fromDate}
            toDate={toDate}
            onChange={(from, to) => {
              setFromDate(from)
              setToDate(to)
            }}
          />
        ) : (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', alignSelf: 'flex-start', padding: '7px 14px', borderRadius: '999px', background: '#FBF3F5', border: '1px solid #E6C5CE', color: '#5B2333', fontSize: '12px', fontWeight: 800 }}>
            📅 Today&apos;s Orders Only ({getTodayIst()})
          </div>
        )}

        {/* New Order Alert Banner */}
        <AnimatePresence>
          {newOrderAlert && (
            <motion.div
              className="new-order-banner"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              style={{ marginBottom: '12px', padding: '10px 16px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.4rem' }}>🔔</span>
                <div>
                  <strong style={{ fontSize: '13px' }}>NEW ORDER: #{newOrderAlert.order_number}</strong>
                  <p style={{ margin: 0, fontSize: '12px', opacity: 0.9 }}>
                    {newOrderAlert.customer_name} • {formatPrice(newOrderAlert.total_amount)} • {newOrderAlert.order_type}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <Link to={`/admin/orders/${newOrderAlert.id}`} className="btn btn--gold btn--sm" style={{ padding: '4px 10px', fontSize: '11px' }}>
                  View →
                </Link>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  style={{ padding: '4px 8px', fontSize: '11px' }}
                  onClick={() => setNewOrderAlert(null)}
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filter & Search Bar */}
        <div style={{ background: '#FFFFFF', padding: '12px 18px', borderRadius: '14px', border: '1px solid rgba(61,37,30,0.1)', marginBottom: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              ['', 'All Orders'],
              ['ONLINE', '🌐 Online Web Orders'],
              ['OFFLINE', '🖥️ POS Counter'],
            ].map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setSourceFilter(val)}
                className={`pos-action-pill ${sourceFilter === val ? 'pos-action-pill--primary' : ''}`}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search Order ID, Customer Name, Mobile..."
            style={{ flex: '1 1 220px', padding: '8px 14px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '12px', fontFamily: 'inherit' }}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '8px 14px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '12px', fontFamily: 'inherit', background: '#FFFFFF' }}
          >
            <option value="">All Statuses</option>
            <option value="NEW">NEW</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="PREPARING">PREPARING</option>
            <option value="READY">READY</option>
            <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      {/* ─── SCROLLABLE ORDERS TABLE SECTION ─── */}
      <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg" style={{ background: '#FFFFFF', borderRadius: '18px', border: '1px solid rgba(61,37,30,0.1)' }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading live orders...
          </div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No orders found matching the filter criteria.
          </div>
        ) : (
          <table className="admin-table" style={{ margin: 0, minWidth: '780px' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#FAF6F0', zIndex: 3, boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <tr>
                <th>Order Number</th>
                <th>Customer &amp; Mobile</th>
                <th>Type &amp; Items</th>
                <th>{isBiller ? 'Payment' : 'Total'}</th>
                <th>Loyalty Points</th>
                <th>Status</th>
                <th>Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((ord) => (
                <tr key={ord.id}>
                  <td>
                    <Link to={`/admin/orders/${ord.id}`} style={{ fontWeight: 800, color: 'var(--cocoa-dark)', textDecoration: 'underline' }}>
                      {ord.order_number}
                    </Link>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: ord.order_source === 'ONLINE' ? '#EEF2FF' : '#F2F4F7', color: ord.order_source === 'ONLINE' ? '#4F46E5' : '#475467' }}>
                        {ord.order_source === 'ONLINE' ? '🌐 ONLINE WEB' : 'POS'}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {formatISTTime(ord.created_at)}
                      </span>
                    </div>
                  </td>

                  <td>
                    <strong>{ord.customer_name}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{ord.customer_mobile}</div>
                  </td>

                  <td>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--caramel)', display: 'block' }}>
                      {ord.order_type}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--cocoa)' }}>
                      {ord.items?.map((i) => `${i.quantity}× ${i.product_name_snapshot}`).join(', ')}
                    </span>
                  </td>

                  <td>
                    {!isBiller && (
                      <strong style={{ fontSize: '14px' }}>{formatPrice(ord.total_amount)}</strong>
                    )}
                    <div style={{ fontSize: '11px', color: ord.payment_status === 'PAID' ? '#2E6F40' : '#B37B24', fontWeight: 700 }}>
                      {ord.payment_method === 'SPLIT' ? 'SPLIT' : ord.payment_status}
                    </div>
                    {!isBiller && ord.payment_method === 'SPLIT' && Array.isArray(ord.payment_breakdown) && (
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        {ord.payment_breakdown.map((p) => `${p.method} ${formatPrice(p.amount)}`).join(' + ')}
                      </div>
                    )}
                  </td>

                  <td>
                    <span style={{ color: ord.points_credited ? '#2E6F40' : '#B37B24', fontWeight: 800 }}>
                      {ord.points_credited ? `✓ +${ord.total_royalty_points} Credited` : `+${ord.total_royalty_points} on Complete`}
                    </span>
                  </td>

                  <td>
                    <span className={`order-badge order-badge--${ord.status.toLowerCase()}`}>
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                    {ord.status === 'CANCELLED' && ord.rejection_reason && (
                      <div style={{ marginTop: '4px', fontSize: '11px', color: '#DC2626', fontWeight: 600, maxWidth: '180px' }}>
                        Reason: {ord.rejection_reason}
                      </div>
                    )}
                  </td>

                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {(ord.status === 'NEW' || ord.status === 'CONFIRMED') && (
                        <>
                          <button
                            type="button"
                            className="pos-btn pos-btn--green"
                            style={{ padding: '5px 10px', fontSize: '11px' }}
                            onClick={() => handleStatusChange(ord.id, 'PREPARING')}
                          >
                            ✓ Accept &amp; Send to KOT
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '5px 10px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626', fontWeight: 700 }}
                            onClick={() => openRejectModal(ord)}
                          >
                            ✕ Reject
                          </button>
                        </>
                      )}
                      {ord.status === 'PREPARING' && (
                        <button
                          type="button"
                          className="btn btn--gold btn--sm"
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                          onClick={() => handleStatusChange(ord.id, 'READY')}
                        >
                          Ready
                        </button>
                      )}
                      {ord.status === 'READY' && (
                        <button
                          type="button"
                          className="btn btn--gold btn--sm"
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                          onClick={() => handleStatusChange(ord.id, ord.order_type === 'DELIVERY' ? 'OUT_FOR_DELIVERY' : 'READY_FOR_PICKUP')}
                        >
                          {ord.order_type === 'DELIVERY' ? 'Out for Delivery' : 'Ready for Pickup'}
                        </button>
                      )}
                      {['OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].includes(ord.status) && (
                        <button
                          type="button"
                          className="btn btn--gold btn--sm"
                          style={{ padding: '4px 8px', fontSize: '11px' }}
                          onClick={() => handleStatusChange(ord.id, 'DELIVERED')}
                        >
                          Delivered / Picked Up
                        </button>
                      )}
                      {ord.status === 'DELIVERED' && (
                        <button
                          type="button"
                          className="btn btn--gold btn--sm"
                          style={{ padding: '4px 8px', fontSize: '11px', background: '#2E6F40', color: '#FFFFFF' }}
                          onClick={() => handleStatusChange(ord.id, 'COMPLETED')}
                        >
                          ✓ Complete &amp; Credit Points
                        </button>
                      )}
                      <Link
                        to={`/admin/pos?editOrderId=${ord.id}`}
                        className="btn btn--outline btn--sm"
                        style={{ padding: '4px 8px', fontSize: '11px', color: '#5B2333', borderColor: '#E6C5CE' }}
                      >
                        ✎ Edit Bill
                      </Link>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        style={{ padding: '4px 8px', fontSize: '11px' }}
                        onClick={() => setActiveInvoiceNumber(ord.order_number)}
                      >
                        🧾 Bill &amp; QR
                      </button>
                      {!['COMPLETED', 'CANCELLED'].includes(ord.status) && (
                        <button
                          type="button"
                          className="btn btn--sm"
                          style={{ padding: '4px 8px', fontSize: '11px', background: 'rgba(186,27,27,0.1)', color: '#BA1B1B' }}
                          onClick={() => handleStatusChange(ord.id, 'CANCELLED')}
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--sm"
                        style={{ padding: '4px 8px', fontSize: '11px', background: '#FDE8E8', color: '#BA1B1B', border: '1px solid rgba(186,27,27,0.2)' }}
                        onClick={() => handleDeleteOrder(ord)}
                        title="Permanently delete order"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {activeInvoiceNumber && (
        <InvoiceModal
          invoiceNumber={activeInvoiceNumber}
          onClose={() => setActiveInvoiceNumber(null)}
        />
      )}

      <ConfirmModal
        open={Boolean(confirmOrder)}
        title="Delete Order"
        message={
          confirmOrder
            ? `Are you sure you want to delete order "${confirmOrder.order_number}"? This will permanently remove its line items, bill, and KOT ticket.`
            : ''
        }
        loading={deletingOrder}
        onCancel={() => setConfirmOrder(null)}
        onConfirm={executeDeleteOrder}
      />

      {rejectOrderTarget && (
        <div className="pos-pay-overlay">
          <div className="pos-pay-modal" style={{ maxWidth: '430px', padding: '20px', display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                Reject Order {rejectOrderTarget.order_number}
              </h3>
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                disabled={rejectSubmitting}
                style={{ border: '1px solid #EAECF0', background: '#F9FAFB', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer', fontWeight: 700 }}
                aria-label="Close reject modal"
              >
                ✕
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#475467' }}>
              Customer: <strong>{rejectOrderTarget.customer_name}</strong> ({rejectOrderTarget.customer_mobile})
            </p>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['Item out of stock', 'Shop closing soon', 'Delivery area unavailable', 'Customer requested cancel'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className={`pos-action-pill ${rejectReason === preset ? 'pos-action-pill--primary' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '11px' }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <form onSubmit={submitRejectOrder} style={{ display: 'grid', gap: '10px' }}>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter reason for rejecting this order..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #D0D5DD', fontSize: '13px', fontFamily: 'inherit' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="pos-action-pill"
                  onClick={() => setRejectOrderTarget(null)}
                  disabled={rejectSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pos-action-pill"
                  disabled={rejectSubmitting}
                  style={{ background: '#DC2626', borderColor: '#DC2626', color: '#FFFFFF', fontWeight: 800 }}
                >
                  {rejectSubmitting ? 'Rejecting...' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
