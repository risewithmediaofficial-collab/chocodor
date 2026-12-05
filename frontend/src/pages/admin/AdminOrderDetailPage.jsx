import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { apiRequest } from '../../api/client'
import { formatPrice } from '../../data/content'
import { formatISTDateTime } from '../../utils/dateTime'

export default function AdminOrderDetailPage() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrder = async () => {
    try {
      setLoading(true)
      const data = await apiRequest(`/admin/orders/${id}`, { isAdmin: true })
      setOrder(data.order)
    } catch (err) {
      setError(err.message || 'Failed to load order')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrder()
  }, [id])

  const handleStatusChange = async (newStatus) => {
    try {
      await apiRequest(`/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        isAdmin: true,
        body: { status: newStatus },
      })
      loadOrder()
    } catch (err) {
      alert(`Error updating order status: ${err.message}`)
    }
  }

  if (loading) return <div style={{ padding: '40px' }}>Loading order details...</div>
  if (error || !order) return <div style={{ padding: '40px', color: '#BA1B1B' }}>Error: {error || 'Order not found'}</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Order {order.order_number}</h1>
          <div className="pos-topbar__crumb">
            Placed on {formatISTDateTime(order.created_at)} &bull; {order.order_type}
          </div>
        </div>

        <div className="pos-topbar__actions">
          <span className={`order-badge order-badge--${order.status.toLowerCase()}`}>
            {order.status.replace(/_/g, ' ')}
          </span>
          <Link to={`/admin/pos?editOrderId=${order.id}`} className="pos-action-pill pos-action-pill--primary">
            ✎ Edit Bill in POS
          </Link>
          <Link to="/admin/orders" className="pos-action-pill">
            ← Back to Orders
          </Link>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', alignItems: 'start' }}>
        {/* Left: Customer & Items */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Customer Info */}
          <div className="admin-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#101828' }}>
              Customer Details
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', fontSize: '13px' }}>
              {[
                ['Name', order.customer_name],
                ['Mobile', order.customer_mobile],
                ['Email', order.customer_email || 'Not provided'],
                ['Order Type', (order.order_type || '').replace(/_/g, ' ')],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '7px 0', borderBottom: '1px solid #F2F4F7' }}>
                  <span style={{ color: '#667085', fontWeight: 600 }}>{label}</span>
                  <strong style={{ color: '#101828', textAlign: 'right' }}>{val}</strong>
                </div>
              ))}
              {order.delivery_address && (
                <div style={{ marginTop: '10px', background: '#FAF6F0', padding: '12px', borderRadius: '10px' }}>
                  <strong>Delivery Address:</strong>
                  <div>
                    {order.delivery_address.doorNo && `${order.delivery_address.doorNo}, `}
                    {order.delivery_address.street}, {order.delivery_address.area}
                  </div>
                  <div>
                    {order.delivery_address.city} - {order.delivery_address.pincode}
                  </div>
                  {order.delivery_address.landmark && (
                    <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>
                      Landmark: {order.delivery_address.landmark}
                    </div>
                  )}
                </div>
              )}
              {order.notes && (
                <div style={{ marginTop: '10px', background: '#FBF3F5', border: '1px solid #E6C5CE', padding: '10px 12px', borderRadius: '10px', fontSize: '12.5px', color: '#9A3412' }}>
                  <strong>Customer Instructions:</strong> {order.notes}
                </div>
              )}
            </div>
          </div>

          {/* Items with Point Snapshots */}
          <div className="admin-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#101828' }}>
              Ordered Items (Snapshots)
            </h3>
            <div className="table-responsive">
              <table className="admin-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Price</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Points</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Qty</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Subtotal</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Total Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items?.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 700, color: '#101828' }}>{item.product_name_snapshot}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatPrice(item.unit_price_snapshot)}</td>
                      <td style={{ color: '#B45309', fontWeight: 700, whiteSpace: 'nowrap' }}>+{item.royalty_points_snapshot} pts</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{item.quantity}</td>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatPrice(item.subtotal)}</td>
                      <td style={{ color: '#B45309', fontWeight: 700, whiteSpace: 'nowrap' }}>+{item.total_points} pts</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Pricing & Workflow Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Order Actions */}
          <div className="admin-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#101828' }}>
              Order Lifecycle Action
            </h3>

            {!['COMPLETED', 'CANCELLED'].includes(order.status) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {order.status === 'NEW' && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    onClick={() => handleStatusChange('CONFIRMED')}
                  >
                    ✓ Confirm Order
                  </button>
                )}
                {order.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    onClick={() => handleStatusChange('PREPARING')}
                  >
                    👩‍🍳 Move to Preparing (Kitchen)
                  </button>
                )}
                {order.status === 'PREPARING' && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    onClick={() => handleStatusChange('READY')}
                  >
                    📦 Mark as Ready &amp; Packed
                  </button>
                )}
                {order.status === 'READY' && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    onClick={() => handleStatusChange(order.order_type === 'DELIVERY' ? 'OUT_FOR_DELIVERY' : 'READY_FOR_PICKUP')}
                  >
                    🛵 Dispatch (Out for Delivery / Pickup)
                  </button>
                )}
                {['OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'].includes(order.status) && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    onClick={() => handleStatusChange('DELIVERED')}
                  >
                    🏠 Mark as Delivered / Handed Over
                  </button>
                )}
                {order.status === 'DELIVERED' && (
                  <button
                    type="button"
                    className="btn btn--gold btn--full"
                    style={{ background: '#2E6F40', color: '#FFFFFF' }}
                    onClick={() => handleStatusChange('COMPLETED')}
                  >
                    👑 Complete Order &amp; Credit {order.total_royalty_points} Points
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--full"
                  style={{ background: 'rgba(186,27,27,0.1)', color: '#BA1B1B', marginTop: '4px' }}
                  onClick={() => handleStatusChange('CANCELLED')}
                >
                  Cancel Order (No Points Credited)
                </button>
              </div>
            )}

            {order.status === 'COMPLETED' && (
              <div style={{ padding: '12px', background: '#ECFDF3', border: '1px solid #BBF7D0', borderRadius: '10px', color: '#15803D', fontSize: '13px', fontWeight: 700 }}>
                ✓ Order Completed: +{order.total_royalty_points} Loyalty Points credited to customer ledger.
              </div>
            )}

            {order.status === 'CANCELLED' && (
              <div style={{ padding: '12px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', color: '#DC2626', fontSize: '13px', fontWeight: 700 }}>
                ✕ Order Cancelled (No points credited).
              </div>
            )}
          </div>

          {/* Payment & Totals */}
          <div className="admin-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#101828' }}>
              Financial Summary
            </h3>

            <div className="cart-summary__lines">
              <div className="cart-summary__line">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              <div className="cart-summary__line">
                <span>Delivery Fee</span>
                <span>{order.delivery_fee === 0 ? 'FREE' : formatPrice(order.delivery_fee)}</span>
              </div>
              {order.reward_discount > 0 && (
                <div className="cart-summary__line" style={{ color: '#2E6F40' }}>
                  <span>Reward Discount ({order.applied_reward_code})</span>
                  <span>−{formatPrice(order.reward_discount)}</span>
                </div>
              )}
              <div className="cart-summary__line cart-summary__line--total">
                <span>Grand Total</span>
                <span>{formatPrice(order.total_amount)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px', fontSize: '13px', color: 'var(--text-muted)' }}>
              Payment Status: <strong>{order.payment_status}</strong> ({order.payment_method})
            </div>
            {order.payment_method === 'SPLIT' && Array.isArray(order.payment_breakdown) && (
              <div style={{ marginTop: '10px', background: '#FAF6F0', padding: '10px', borderRadius: '10px', fontSize: '13px' }}>
                <strong>Split Payment:</strong>
                {order.payment_breakdown.map((part) => (
                  <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span>{part.method}</span>
                    <span>{formatPrice(part.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
