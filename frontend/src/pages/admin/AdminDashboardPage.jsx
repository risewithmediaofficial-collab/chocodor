import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Crown,
  IndianRupee,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { formatPrice } from '../../data/content'
import InvoiceModal from '../../components/InvoiceModal'
import DateRangeFilter from '../../components/admin/DateRangeFilter'

function getTodayIst() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0]
}

const cardStyle = {
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: '16px',
  padding: '18px',
}

function DonutChart({ segments, title, value, subtitle }) {
  let offset = 0
  const total = segments.reduce((sum, item) => sum + Math.max(Number(item.value) || 0, 0), 0)
  const normalized = total > 0 ? segments : [{ label: 'Empty', value: 1, color: '#F2F4F7' }]

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: 132, height: 132, flexShrink: 0 }}>
        <svg viewBox="0 0 100 100" width="132" height="132" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="50" cy="50" r="38" fill="none" stroke="#F2F4F7" strokeWidth="12" />
          {normalized.map((item) => {
            const portion = total > 0 ? (Math.max(Number(item.value) || 0, 0) / total) * 100 : 100
            const circle = (
              <circle
                key={item.label}
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke={item.color}
                strokeWidth="12"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${portion} ${100 - portion}`}
                strokeDashoffset={-offset}
              />
            )
            offset += portion
            return circle
          })}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <strong style={{ display: 'block', fontSize: '1.05rem', fontWeight: 800, color: '#101828' }}>{value}</strong>
            <span style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>{subtitle}</span>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, minWidth: '150px' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#101828' }}>{title}</h3>
        <div style={{ display: 'grid', gap: '8px' }}>
          {segments.map((item) => (
            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '12.5px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#475467', fontWeight: 500 }}>
                <span style={{ width: 9, height: 9, borderRadius: 999, background: item.color }} />
                {item.label}
              </span>
              <strong style={{ color: '#101828', fontWeight: 700 }}>{item.display ?? item.value}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BarChart({ title, subtitle, bars }) {
  const max = Math.max(...bars.map((bar) => Math.abs(Number(bar.value) || 0)), 1)

  return (
    <div style={cardStyle}>
      <div style={{ marginBottom: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>{title}</h3>
        <span style={{ fontSize: '12px', color: '#667085' }}>{subtitle}</span>
      </div>
      <div style={{ display: 'grid', gap: '13px' }}>
        {bars.map((bar) => {
          const width = Math.max((Math.abs(Number(bar.value) || 0) / max) * 100, Number(bar.value) ? 8 : 2)
          return (
            <div key={bar.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '5px', fontSize: '12px' }}>
                <span style={{ color: '#475467', fontWeight: 600 }}>{bar.label}</span>
                <strong style={{ color: bar.color, fontWeight: 800 }}>{bar.display ?? bar.value}</strong>
              </div>
              <div style={{ height: 8, borderRadius: 999, background: '#F2F4F7', overflow: 'hidden' }}>
                <div style={{ width: `${width}%`, height: '100%', borderRadius: 999, background: bar.color }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { admin } = useAuth()
  const isBiller = admin?.role === 'BILLING_STAFF'
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [fromDate, setFromDate] = useState(() => getTodayIst())
  const [toDate, setToDate] = useState(() => getTodayIst())
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState(null)

  const loadStats = async () => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (isBiller) {
        const today = getTodayIst()
        params.append('fromDate', today)
        params.append('toDate', today)
      } else if (!fromDate && !toDate) {
        params.append('allTime', '1')
      } else {
        if (fromDate) params.append('fromDate', fromDate)
        if (toDate) params.append('toDate', toDate)
      }
      const data = await apiRequest(`/admin/dashboard?${params.toString()}`, { isAdmin: true })
      setStats(data)
    } catch (err) {
      console.error('Failed to load dashboard stats:', err)
      setError(err.message || 'Failed to load dashboard statistics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStats()
  }, [fromDate, toDate, isBiller])

  if (loading) {
    return (
      <div style={{ padding: '48px 20px', textAlign: 'center', color: '#667085', fontSize: '13.5px', fontWeight: 600 }}>
        Loading live store metrics...
      </div>
    )
  }

  const isTodayFilter = stats?.filter?.isToday !== false
  const periodLabel = isBiller
    ? 'Today'
    : stats?.filter?.isAllTime
    ? 'All Time'
    : isTodayFilter
    ? 'Today'
    : 'Selected Period'
  const lowStock = stats?.stockSummary?.lowStock || []
  const recentMovements = stats?.stockSummary?.recentMovements || []
  const staffAttendance = stats?.staffSummary?.attendance || []
  const paymentBreakdown = stats?.paymentBreakdown || {}
  const activeStaff = stats?.staffSummary?.activeStaff || 0
  const presentStaff = stats?.staffSummary?.presentToday || 0
  const lowStockCount = stats?.stockSummary?.lowStockCount || 0
  const materialsCount = stats?.stockSummary?.materialsCount || 0
  const healthyStockCount = Math.max(materialsCount - lowStockCount, 0)
  const estimatedProfit = stats?.operationsSummary?.estimatedProfit || 0

  const movementIn = recentMovements.filter((row) => row.type === 'IN').reduce((sum, row) => sum + Number(row.quantity || 0), 0)
  const movementOut = recentMovements.filter((row) => row.type !== 'IN').reduce((sum, row) => sum + Math.abs(Number(row.quantity || 0)), 0)

  const paymentSegments = [
    { label: 'Cash', value: paymentBreakdown.CASH || 0, display: formatPrice(paymentBreakdown.CASH || 0), color: '#16A34A' },
    { label: 'UPI', value: paymentBreakdown.UPI || 0, display: formatPrice(paymentBreakdown.UPI || 0), color: '#5B2333' },
    { label: 'Card', value: paymentBreakdown.CARD || 0, display: formatPrice(paymentBreakdown.CARD || 0), color: '#0F172A' },
    { label: 'Split', value: paymentBreakdown.SPLIT || 0, display: formatPrice(paymentBreakdown.SPLIT || 0), color: '#6366F1' },
    { label: 'Hold / Unpaid', value: paymentBreakdown.HOLD || 0, display: formatPrice(paymentBreakdown.HOLD || 0), color: '#F59E0B' },
  ]
  const stockSegments = [
    { label: 'Healthy Stock', value: healthyStockCount, color: '#16A34A' },
    { label: 'Low Stock', value: lowStockCount, color: '#EF4444' },
  ]
  const staffSegments = [
    { label: 'Present', value: presentStaff, color: '#16A34A' },
    { label: 'Not Marked', value: Math.max(activeStaff - presentStaff, 0), color: '#E4E7EC' },
  ]

  const kpiCards = isBiller
    ? [
        {
          label: "Today's Bills",
          value: stats?.todayOrders || 0,
          sub: `${stats?.completedOrders || 0} completed • ${stats?.pendingOrders || 0} pending`,
          icon: ShoppingBag,
          tint: '#ECFDF3',
          accent: '#16A34A',
        },
      ]
    : [
        {
          label: `${periodLabel} Revenue`,
          value: formatPrice(stats?.todaySales || 0),
          sub: `Paid ${formatPrice(stats?.paidRevenue ?? stats?.todaySales ?? 0)} • Hold ${formatPrice(stats?.holdRevenue || 0)} • Lifetime ${formatPrice(stats?.totalSales || 0)}`,
          icon: IndianRupee,
          tint: '#FBF3F5',
          accent: '#5B2333',
        },
        {
          label: `${periodLabel} Orders`,
          value: stats?.todayOrders || 0,
          sub: `${stats?.completedOrders || 0} completed • ${stats?.pendingOrders || 0} pending`,
          icon: ShoppingBag,
          tint: '#ECFDF3',
          accent: '#16A34A',
        },
        {
          label: 'Gross & Net Profit',
          value: formatPrice(stats?.operationsSummary?.grossProfit ?? (stats?.todaySales || 0)),
          sub: `Net ${formatPrice(estimatedProfit)} • Cost ${formatPrice((stats?.operationsSummary?.makingCost || 0) + (stats?.operationsSummary?.parcelCost || 0))}`,
          icon: TrendingUp,
          tint: '#EEF2FF',
          accent: '#4F46E5',
        },
        {
          label: 'Loyalty & Stock',
          value: `${stats?.totalMembers || 0} Members`,
          sub: `${healthyStockCount}/${materialsCount} materials healthy`,
          icon: Crown,
          tint: '#FEF3C7',
          accent: '#D97706',
        },
      ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
      {/* ─── TOP HEADER BAR (RestroBit / PetPooja Style) ─── */}
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Store Overview &amp; Live Metrics</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Real-time Analytics &amp; Bills</div>
        </div>

        <div className="pos-topbar__actions">
          <Link to="/admin/pos" className="pos-action-pill pos-action-pill--primary">
            <Plus size={14} strokeWidth={2.5} /> New POS Bill
          </Link>
          <Link to="/admin/orders" className="pos-action-pill">
            <ClipboardList size={14} strokeWidth={2.1} /> View All Orders
          </Link>
          <button type="button" className="pos-action-pill" onClick={loadStats}>
            <RefreshCw size={13} strokeWidth={2.1} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>⚠️ {error}</span>
          <button type="button" className="pos-action-pill" onClick={loadStats}>Retry</button>
        </div>
      )}

      {/* ─── DATE RANGE FILTER (Hidden for Biller: Today's Bills Only) ─── */}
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
          📅 Today&apos;s Bills Only ({getTodayIst()})
        </div>
      )}

      {/* ─── TOP 4 KPI CARDS ─── */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} style={{ ...cardStyle, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#667085', marginBottom: '6px' }}>{kpi.label}</div>
                <div style={{ fontSize: '1.55rem', fontWeight: 800, color: '#101828', lineHeight: 1.15 }}>{kpi.value}</div>
                <div style={{ fontSize: '11.5px', color: '#667085', marginTop: '6px' }}>{kpi.sub}</div>
              </div>
              <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: kpi.tint, color: kpi.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={20} strokeWidth={2.2} />
              </div>
            </div>
          )
        })}
      </section>

      {/* ─── ORDER PIPELINE & PAYMENT MIX ─── */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Order Pipeline</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>{periodLabel} order flow</span>
            </div>
            <Link to="/admin/pos" className="pos-action-pill pos-action-pill--primary" style={{ padding: '6px 12px', fontSize: '11.5px' }}>
              <Plus size={13} /> New Bill
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', alignItems: 'end', height: 148, paddingTop: '10px' }}>
            {[
              { label: 'Orders', value: stats?.todayOrders || 0, color: '#0F172A' },
              { label: 'Pending', value: stats?.pendingOrders || 0, color: '#EF4444' },
              { label: 'Kitchen', value: stats?.processingOrders || 0, color: '#5B2333' },
              { label: 'Done', value: stats?.completedOrders || 0, color: '#16A34A' },
            ].map((bar) => {
              const maxOrder = Math.max(stats?.todayOrders || 0, stats?.pendingOrders || 0, stats?.processingOrders || 0, stats?.completedOrders || 0, 1)
              return (
                <div key={bar.label} style={{ display: 'grid', gap: '8px', alignItems: 'end', height: '100%' }}>
                  <div
                    style={{
                      alignSelf: 'end',
                      height: `${Math.max((bar.value / maxOrder) * 100, bar.value ? 14 : 6)}%`,
                      minHeight: 6,
                      borderRadius: '10px 10px 4px 4px',
                      background: bar.color,
                    }}
                  />
                  <div style={{ textAlign: 'center' }}>
                    <strong style={{ display: 'block', fontSize: '15px', fontWeight: 800, color: '#101828' }}>{bar.value}</strong>
                    <span style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>{bar.label}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {!isBiller && (
          <div style={cardStyle}>
            <DonutChart
              title="Payment Mix"
              value={formatPrice(stats?.todaySales || 0)}
              subtitle="collected"
              segments={paymentSegments}
            />
          </div>
        )}
      </section>

      {/* ─── OPERATIONS FLOW, STOCK HEALTH, STAFF ATTENDANCE ─── */}
      {!isBiller && (
      <>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
        <BarChart
          title="Operations & Profit Flow"
          subtitle="Revenue, item/parcel costs, gross profit, expenses & net profit."
          bars={[
            { label: 'Sales Revenue', value: stats?.todaySales || 0, display: formatPrice(stats?.todaySales || 0), color: '#16A34A' },
            { label: 'Making & Parcel Cost', value: (stats?.operationsSummary?.makingCost || 0) + (stats?.operationsSummary?.parcelCost || 0), display: formatPrice((stats?.operationsSummary?.makingCost || 0) + (stats?.operationsSummary?.parcelCost || 0)), color: '#D97706' },
            { label: 'Gross Profit', value: stats?.operationsSummary?.grossProfit ?? (stats?.todaySales || 0), display: formatPrice(stats?.operationsSummary?.grossProfit ?? (stats?.todaySales || 0)), color: '#4F46E5' },
            { label: 'Expenses & Purchases', value: (stats?.operationsSummary?.expenses || 0) + (stats?.operationsSummary?.purchases || 0), display: formatPrice((stats?.operationsSummary?.expenses || 0) + (stats?.operationsSummary?.purchases || 0)), color: '#EF4444' },
            { label: 'Net Profit', value: estimatedProfit, display: formatPrice(estimatedProfit), color: '#0F172A' },
          ]}
        />

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
          <DonutChart
            title="Stock Health"
            value={`${healthyStockCount}/${materialsCount}`}
            subtitle="healthy"
            segments={stockSegments}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid #F2F4F7' }}>
            <span style={{ fontSize: '12px', color: lowStockCount ? '#DC2626' : '#16A34A', fontWeight: 700 }}>
              {lowStockCount ? `${lowStockCount} material needs refill` : 'All materials above minimum'}
            </span>
            <Link to="/admin/stock" className="pos-action-pill" style={{ padding: '6px 10px', fontSize: '11.5px' }}>
              <Boxes size={13} /> Open Stock
            </Link>
          </div>
        </div>

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
          <DonutChart
            title="Staff Attendance"
            value={`${presentStaff}/${activeStaff}`}
            subtitle="present"
            segments={staffSegments}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid #F2F4F7' }}>
            <span style={{ fontSize: '12px', color: '#667085', fontWeight: 600 }}>
              {presentStaff} active today
            </span>
            <Link to="/admin/staff" className="pos-action-pill" style={{ padding: '6px 10px', fontSize: '11.5px' }}>
              <Users size={13} /> Manage Staff
            </Link>
          </div>
        </div>
      </section>

      {/* ─── STOCK MOVEMENT, ALERTS & STAFF TIMELINE ─── */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
        <BarChart
          title="Stock Movement"
          subtitle="Latest raw material in/out activity."
          bars={[
            { label: 'Stock In', value: movementIn, display: movementIn, color: '#16A34A' },
            { label: 'Stock Out', value: movementOut, display: movementOut, color: '#EF4444' },
            { label: 'Wastage', value: stats?.operationsSummary?.wastageQuantity || 0, display: stats?.operationsSummary?.wastageQuantity || 0, color: '#5B2333' },
          ]}
        />

        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Stock Alerts</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Materials needing refill</span>
            </div>
            <Link to="/admin/stock" className="pos-action-pill" style={{ padding: '6px 10px', fontSize: '11.5px' }}>
              Stock
            </Link>
          </div>

          {lowStock.length === 0 ? (
            <div style={{ padding: '14px', borderRadius: '10px', background: '#ECFDF3', color: '#15803D', fontSize: '12.5px', fontWeight: 700 }}>
              ✓ All raw materials are above minimum stock.
            </div>
          ) : (
            <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
              <table className="admin-table" style={{ minWidth: '320px', margin: 0 }}>
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Current</th>
                    <th>Min</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: '11px', color: '#667085' }}>{item.supplier || 'No supplier'}</div>
                      </td>
                      <td style={{ color: '#DC2626', fontWeight: 800 }}>{item.current_stock} {item.unit}</td>
                      <td>{item.min_stock} {item.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Staff Timeline</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Today check-in / check-out</span>
            </div>
            <Link to="/admin/staff" className="pos-action-pill" style={{ padding: '6px 10px', fontSize: '11.5px' }}>
              Staff
            </Link>
          </div>

          {staffAttendance.length === 0 ? (
            <div style={{ padding: '14px', borderRadius: '10px', background: '#F9FAFB', color: '#667085', fontSize: '12.5px', fontWeight: 600 }}>
              No staff attendance marked today.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {staffAttendance.map((row) => (
                <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', padding: '8px 0', borderBottom: '1px solid #F2F4F7' }}>
                  <div>
                    <strong style={{ fontSize: '13px', color: '#101828' }}>{row.staff_name}</strong>
                    <div style={{ marginTop: '5px', height: 7, borderRadius: 999, background: '#F2F4F7', overflow: 'hidden' }}>
                      <div style={{ width: row.check_out ? '100%' : row.check_in ? '55%' : '5%', height: '100%', borderRadius: 999, background: row.check_out ? '#16A34A' : '#5B2333' }} />
                    </div>
                  </div>
                  <span style={{ color: '#16A34A', fontWeight: 700, fontSize: '12px', whiteSpace: 'nowrap' }}>
                    {row.check_in ? new Date(row.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    {row.check_out ? ` - ${new Date(row.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ─── LOYALTY & RECENT MOVEMENTS ─── */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
        <div style={cardStyle}>
          <div style={{ fontSize: '12px', color: '#667085', fontWeight: 700 }}>Loyalty Members</div>
          <div style={{ marginTop: '8px', fontSize: '1.7rem', fontWeight: 800, color: '#5B2333' }}>{stats?.totalMembers || 0}</div>
          <div style={{ marginTop: '10px', height: 8, borderRadius: 999, background: '#F2F4F7', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min((Number(stats?.activePointsPool || 0) / Math.max(Number(stats?.pointsIssued || 1), 1)) * 100, 100)}%`, height: '100%', borderRadius: 999, background: '#5B2333' }} />
          </div>
          <div style={{ marginTop: '8px', color: '#667085', fontSize: '12px' }}>{stats?.activePointsPool || 0} active points pool</div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '12px', color: '#667085', fontWeight: 700 }}>Points Issued ({periodLabel})</div>
          <div style={{ marginTop: '8px', fontSize: '1.7rem', fontWeight: 800, color: '#101828' }}>{stats?.periodPointsIssued || 0} pts</div>
          <div style={{ marginTop: '10px', height: 8, borderRadius: 999, background: '#F2F4F7', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min((Number(stats?.periodPointsIssued || 0) / Math.max(Number(stats?.pointsIssued || 1), 1)) * 100, 100)}%`, height: '100%', borderRadius: 999, background: '#16A34A' }} />
          </div>
          <div style={{ marginTop: '8px', color: '#667085', fontSize: '12px' }}>Lifetime issued {stats?.pointsIssued || 0} pts</div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '12px', color: '#667085', fontWeight: 700, marginBottom: '10px' }}>Recent Stock Movements</div>
          <div style={{ display: 'grid', gap: '8px' }}>
            {recentMovements.slice(0, 4).map((row) => (
              <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '12px', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: '12.5px', color: '#101828' }}>{row.material_name}</strong>
                  <div style={{ fontSize: '11px', color: '#667085' }}>{row.reason || 'Manual update'}</div>
                </div>
                <strong style={{ fontSize: '12px', color: row.type === 'IN' ? '#16A34A' : '#DC2626' }}>{row.type} {row.quantity}</strong>
              </div>
            ))}
            {recentMovements.length === 0 && <p style={{ margin: 0, color: '#667085', fontSize: '12.5px' }}>No stock movement recorded yet.</p>}
          </div>
        </div>
      </section>
      </>
      )}

      {/* ─── LIVE INVOICES & BILLS REGISTRY ─── */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#101828', margin: 0 }}>
              Live Invoices &amp; Bills Registry
            </h3>
            <span style={{ fontSize: '12px', color: '#667085' }}>
              Click any bill to open full receipt, item breakdown &amp; QR pass.
            </span>
          </div>
          <Link to="/admin/orders" className="pos-action-pill" style={{ color: '#5B2333', borderColor: '#E6C5CE', background: '#FBF3F5' }}>
            View Full Registry <ArrowUpRight size={14} />
          </Link>
        </div>

        {!stats?.recentOrders || stats.recentOrders.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#667085', fontSize: '13px', background: '#F9FAFB', borderRadius: '12px' }}>
            No orders placed in this period yet.
          </div>
        ) : (
          <div className="table-responsive admin-scroll-panel admin-scroll-panel--md">
            <table className="admin-table" style={{ width: '100%', whiteSpace: 'nowrap', margin: 0 }}>
              <thead>
                <tr>
                  <th>Invoice / Order</th>
                  <th>Customer</th>
                  <th>Mobile</th>
                  <th>Channel</th>
                  <th>Bill Total</th>
                  <th>Payment</th>
                  <th>Points</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((ord) => (
                  <tr key={ord.id} style={{ cursor: 'pointer' }} onClick={() => setActiveInvoiceNumber(ord.order_number)}>
                    <td>
                      <strong style={{ color: '#101828' }}>{ord.order_number}</strong>
                    </td>
                    <td style={{ fontWeight: 600 }}>{ord.customer_name}</td>
                    <td style={{ color: '#667085' }}>{ord.customer_mobile || '—'}</td>
                    <td>
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: ord.order_source === 'OFFLINE' ? '#FBF3F5' : '#ECFDF3', color: ord.order_source === 'OFFLINE' ? '#5B2333' : '#15803D' }}>
                        {ord.order_source === 'OFFLINE' ? 'Offline POS' : 'Online Store'}
                      </span>
                    </td>
                    <td style={{ fontWeight: 800, fontSize: '13.5px', color: '#101828' }}>
                      {formatPrice(ord.total_amount)}
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: ord.payment_status === 'PAID' ? '#16A34A' : '#D97706' }}>
                        {ord.payment_method === 'SPLIT' ? 'SPLIT' : ord.payment_method} / {ord.payment_status}
                      </span>
                      {ord.payment_method === 'SPLIT' && Array.isArray(ord.payment_breakdown) && (
                        <span style={{ display: 'block', fontSize: '10.5px', color: '#667085' }}>
                          {ord.payment_breakdown.map((p) => `${p.method}: ${formatPrice(p.amount)}`).join(' + ')}
                        </span>
                      )}
                    </td>
                    <td>
                      <span style={{ color: '#5B2333', fontWeight: 700 }}>+{ord.total_royalty_points} pts</span>
                    </td>
                    <td>
                      <span className={`order-badge order-badge--${ord.status.toLowerCase()}`}>
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ color: '#667085', fontSize: '12px' }}>
                      {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="pos-action-pill pos-action-pill--primary"
                        style={{ padding: '5px 10px', fontSize: '11.5px' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveInvoiceNumber(ord.order_number)
                        }}
                      >
                        <ReceiptText size={13} /> View Bill
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invoice Printing Modal */}
      {activeInvoiceNumber && (
        <InvoiceModal
          invoiceNumber={activeInvoiceNumber}
          onClose={() => setActiveInvoiceNumber(null)}
        />
      )}
    </div>
  )
}
