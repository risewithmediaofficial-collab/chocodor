import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, Pencil, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { formatPrice } from '../../data/content'
import { formatISTDateTime } from '../../utils/dateTime'
import InvoiceModal from '../../components/InvoiceModal'
import ConfirmModal from '../../components/ConfirmModal'
import DateRangeFilter from '../../components/admin/DateRangeFilter'

function getTodayIst() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0]
}

export default function AdminBillsPage() {
  const { admin } = useAuth()
  const isBiller = admin?.role === 'BILLING_STAFF'
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [confirmBill, setConfirmBill] = useState(null)
  const [search, setSearch] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('ALL') // 'ALL' | 'PAID' | 'HOLD'
  const [sourceFilter, setSourceFilter] = useState('') // '' | 'OFFLINE' | 'ONLINE'
  const [fromDate, setFromDate] = useState(() => getTodayIst())
  const [toDate, setToDate] = useState(() => getTodayIst())
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const loadBills = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      params.append('limit', '300')
      if (sourceFilter) params.append('source', sourceFilter)
      if (search.trim()) params.append('search', search.trim())
      if (fromDate) params.append('fromDate', fromDate)
      if (toDate) params.append('toDate', toDate)
      const data = await apiRequest(`/admin/orders?${params.toString()}`, { isAdmin: true })
      setBills(Array.isArray(data?.orders) ? data.orders : [])
    } catch (err) {
      console.error('Failed to load bills:', err)
      setError(err.message || 'Failed to load bills')
    } finally {
      setLoading(false)
    }
  }, [sourceFilter, search, fromDate, toDate])

  useEffect(() => {
    loadBills()
  }, [loadBills])

  const handleDeleteBill = (bill) => {
    setConfirmBill(bill)
  }

  const executeDeleteBill = async () => {
    if (!confirmBill) return
    try {
      setDeletingId(confirmBill.id)
      await apiRequest(`/admin/orders/${confirmBill.id}`, {
        method: 'DELETE',
        isAdmin: true,
      })
      setConfirmBill(null)
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
      await loadBills()
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeletingId(null)
    }
  }

  const activeBills = useMemo(
    () => bills.filter((b) => b.status !== 'CANCELLED'),
    [bills]
  )

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (paymentFilter === 'PAID') return b.payment_status === 'PAID'
      if (paymentFilter === 'HOLD') return b.payment_status === 'PENDING' && b.status !== 'CANCELLED'
      return true
    })
  }, [bills, paymentFilter])

  const summary = useMemo(() => {
    const totalBilled = activeBills.reduce((s, b) => s + Number(b.total_amount || 0), 0)
    const paidTotal = activeBills
      .filter((b) => b.payment_status === 'PAID')
      .reduce((s, b) => s + Number(b.total_amount || 0), 0)
    const holdTotal = activeBills
      .filter((b) => b.payment_status === 'PENDING')
      .reduce((s, b) => s + Number(b.total_amount || 0), 0)
    return {
      count: activeBills.length,
      totalBilled,
      paidTotal,
      holdTotal,
    }
  }, [activeBills])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Bills &amp; Invoices Dashboard</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; View, Print, Edit &amp; Delete Bills</div>
        </div>
        <div className="pos-topbar__actions">
          <Link to="/admin/pos" className="pos-action-pill pos-action-pill--primary">
            <FileSpreadsheet size={13} /> + New Bill
          </Link>
          <button type="button" className="pos-action-pill" onClick={loadBills}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>⚠️ {error}</span>
          <button type="button" className="pos-action-pill" onClick={loadBills}>Retry</button>
        </div>
      )}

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

      {/* Summary KPI Cards (Biller sees only Today's Bills count, no revenue) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        {(isBiller
          ? [["Today's Bills", summary.count, '#101828']]
          : [
              ['Total Bills', summary.count, '#101828'],
              ['Total Billed Revenue', formatPrice(summary.totalBilled), '#5B2333'],
              ['Paid Collected', formatPrice(summary.paidTotal), '#16A34A'],
              ['Hold / Unpaid Bills', formatPrice(summary.holdTotal), '#D97706'],
            ]
        ).map(([label, val, color]) => (
          <div key={label} className="admin-card" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#667085' }}>{label}</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color, marginTop: '4px' }}>{val}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="admin-card" style={{ padding: '12px 16px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            ['ALL', 'All Bills'],
            ['PAID', 'Paid'],
            ['HOLD', 'Hold / Unpaid'],
          ].map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setPaymentFilter(val)}
              className={`pos-action-pill ${paymentFilter === val ? 'pos-action-pill--primary' : ''}`}
              style={{ padding: '6px 12px', fontSize: '12px' }}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          className="pos-select"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          style={{ width: 'auto', padding: '7px 12px', fontSize: '12px' }}
        >
          <option value="">All Sources</option>
          <option value="OFFLINE">POS Counter</option>
          <option value="ONLINE">Online Web</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Bill / Invoice #, Customer, Mobile..."
          className="pos-search-input"
          style={{ flex: '1 1 220px', padding: '7px 12px', fontSize: '12.5px' }}
        />
      </div>

      {/* Bills Table */}
      <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg" style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #EAECF0' }}>
        {loading ? (
          <div style={{ padding: '50px', textAlign: 'center', color: '#667085' }}>Loading bills...</div>
        ) : filteredBills.length === 0 ? (
          <div style={{ padding: '50px', textAlign: 'center', color: '#667085' }}>No bills found for the selected filter.</div>
        ) : (
          <table className="admin-table" style={{ margin: 0 }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 3 }}>
              <tr>
                <th>Bill / Invoice</th>
                <th>Customer</th>
                <th>Type &amp; Source</th>
                <th>Items</th>
                <th>Payment</th>
                {!isBiller && <th>Total</th>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBills.map((bill) => {
                const isHold = bill.payment_status === 'PENDING' && bill.status !== 'CANCELLED'
                const isCancelled = bill.status === 'CANCELLED'
                return (
                  <tr key={bill.id} style={{ opacity: isCancelled ? 0.55 : 1 }}>
                    <td>
                      <strong style={{ color: '#101828' }}>{bill.invoice_number || bill.order_number}</strong>
                      <div style={{ fontSize: '11px', color: '#667085' }}>
                        {bill.order_number} &bull; {formatISTDateTime(bill.created_at, { includeYear: false })}
                      </div>
                    </td>
                    <td>
                      <strong>{bill.customer_name}</strong>
                      <div style={{ fontSize: '11.5px', color: '#667085' }}>{bill.customer_mobile}</div>
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#344054' }}>
                        {bill.order_type === 'PICKUP' ? 'PARCEL' : bill.order_type}
                      </span>
                      <div style={{ marginTop: '2px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: bill.order_source === 'ONLINE' ? '#EEF2FF' : '#F2F4F7', color: bill.order_source === 'ONLINE' ? '#4F46E5' : '#475467' }}>
                          {bill.order_source === 'ONLINE' ? 'ONLINE WEB' : 'POS'}
                        </span>
                      </div>
                    </td>
                    <td style={{ maxWidth: '240px', fontSize: '12px', color: '#475467' }}>
                      {(bill.items || []).map((i) => `${i.quantity}× ${i.product_name_snapshot}`).join(', ') || '—'}
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: isCancelled ? '#FEF2F2' : isHold ? '#FEF3C7' : '#ECFDF3',
                          color: isCancelled ? '#DC2626' : isHold ? '#B45309' : '#15803D',
                        }}
                      >
                        {isCancelled ? 'CANCELLED' : isHold ? 'HOLD / UNPAID' : `PAID (${bill.payment_method || 'CASH'})`}
                      </span>
                    </td>
                    {!isBiller && (
                      <td style={{ fontWeight: 800, fontSize: '13.5px', color: '#101828', whiteSpace: 'nowrap' }}>
                        {formatPrice(bill.total_amount)}
                      </td>
                    )}
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {bill.invoice_number && (
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '5px 9px', fontSize: '11.5px' }}
                            onClick={() => setActiveInvoiceNumber(bill.invoice_number)}
                            title="View / Print Bill"
                          >
                            <Printer size={12} /> Print
                          </button>
                        )}
                        <Link
                          to={`/admin/pos?editOrderId=${bill.id}`}
                          className="pos-action-pill"
                          style={{ padding: '5px 9px', fontSize: '11.5px', color: '#5B2333', borderColor: '#E6C5CE' }}
                        >
                          <Pencil size={12} /> Edit
                        </Link>
                        <button
                          type="button"
                          disabled={deletingId === bill.id}
                          className="pos-action-pill"
                          style={{ padding: '5px 9px', fontSize: '11.5px', color: '#DC2626', borderColor: '#FECACA', background: '#FEF2F2' }}
                          onClick={() => handleDeleteBill(bill)}
                          title="Delete unwanted bill"
                        >
                          <Trash2 size={12} /> {deletingId === bill.id ? '...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {activeInvoiceNumber && (
        <InvoiceModal invoiceNumber={activeInvoiceNumber} onClose={() => setActiveInvoiceNumber(null)} />
      )}

      <ConfirmModal
        open={Boolean(confirmBill)}
        title="Delete Bill"
        message={
          confirmBill
            ? `Delete bill "${confirmBill.invoice_number || confirmBill.order_number}" (${formatPrice(confirmBill.total_amount)})? This permanently removes the bill, order items, and KOT.`
            : ''
        }
        loading={Boolean(deletingId)}
        onCancel={() => setConfirmBill(null)}
        onConfirm={executeDeleteBill}
      />
    </div>
  )
}
