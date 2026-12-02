import { useEffect, useState } from 'react'
import {
  Armchair,
  Clock,
  MessageSquareHeart,
  PackagePlus,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import ConfirmModal from '../../components/ConfirmModal'
import { formatPrice } from '../../data/content'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'

const today = () => new Date().toISOString().slice(0, 10)

const EXPENSE_CATEGORIES = [
  'Salary & Wages',
  'Shop Rent',
  'Electricity & Gas',
  'Petrol & Delivery',
  'Packaging & Parcel',
  'Raw Material / Groceries',
  'Maintenance & Repairs',
  'Marketing & Ads',
  'Cleaning & Supplies',
  'Miscellaneous',
  'Other (Custom)',
]

const DEFAULT_OPERATIONS_DATA = {
  tables: [],
  materials: [],
  shifts: [],
  purchases: [],
  wastage: [],
  expenses: [],
  feedback: [],
  profit: {},
}

export default function AdminOperationsPage() {
  const [data, setData] = useState(DEFAULT_OPERATIONS_DATA)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeModal, setActiveModal] = useState(null) // 'table' | 'expense' | 'purchase' | 'wastage' | 'shift' | 'feedback' | null
  const [logFilter, setLogFilter] = useState('ALL') // 'ALL' | 'Purchase' | 'Wastage' | 'Expense' | 'Feedback'

  const [tableForm, setTableForm] = useState({ name: '', capacity: 2, notes: '' })
  const [expenseForm, setExpenseForm] = useState({
    date: today(),
    category: EXPENSE_CATEGORIES[0],
    customCategory: '',
    amount: '',
    paidBy: 'CASH',
    notes: '',
  })
  const [purchaseForm, setPurchaseForm] = useState({ materialId: '', vendor: '', invoiceNo: '', quantity: '', unitCost: '' })
  const [wastageForm, setWastageForm] = useState({ materialId: '', quantity: '', reason: '' })
  const [shiftForm, setShiftForm] = useState({ staffName: '', openingCash: '' })
  const [closeShiftForm, setCloseShiftForm] = useState({ shiftId: '', cashSales: '', upiSales: '', cardSales: '', expenses: '', closingCash: '' })
  const [feedbackForm, setFeedbackForm] = useState({ customerName: '', mobile: '', rating: 5, feedback: '' })

  useBodyScrollLock(Boolean(activeModal))

  const materials = data?.materials || []
  const openShifts = (data?.shifts || []).filter((shift) => shift.status === 'OPEN')

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await apiRequest('/admin/operations', { isAdmin: true })
      if (res) {
        setData({
          tables: Array.isArray(res.tables) ? res.tables : [],
          materials: Array.isArray(res.materials) ? res.materials : [],
          shifts: Array.isArray(res.shifts) ? res.shifts : [],
          purchases: Array.isArray(res.purchases) ? res.purchases : [],
          wastage: Array.isArray(res.wastage) ? res.wastage : [],
          expenses: Array.isArray(res.expenses) ? res.expenses : [],
          feedback: Array.isArray(res.feedback) ? res.feedback : [],
          profit: res.profit || {},
        })
        const firstMaterial = res.materials?.[0]?.id || ''
        setPurchaseForm((prev) => ({ ...prev, materialId: prev.materialId || firstMaterial }))
        setWastageForm((prev) => ({ ...prev, materialId: prev.materialId || firstMaterial }))
        setCloseShiftForm((prev) => ({ ...prev, shiftId: prev.shiftId || res.shifts?.find((s) => s.status === 'OPEN')?.id || '' }))
      }
    } catch (err) {
      console.error('Operations load failed:', err)
      setError(err.message || 'Operations load failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const submit = async (endpoint, body, reset) => {
    try {
      await apiRequest(endpoint, { method: 'POST', isAdmin: true, body })
      if (reset) reset()
      setActiveModal(null)
      await load()
    } catch (err) {
      alert(err.message)
    }
  }

  const patch = async (endpoint, body, closeOnSuccess = false) => {
    try {
      await apiRequest(endpoint, { method: 'PATCH', isAdmin: true, body })
      if (closeOnSuccess) setActiveModal(null)
      await load()
    } catch (err) {
      alert(err.message)
    }
  }

  const [confirmTable, setConfirmTable] = useState(null)
  const [deletingTable, setDeletingTable] = useState(false)

  const removeTable = (table) => {
    setConfirmTable(table)
  }

  const executeRemoveTable = async () => {
    if (!confirmTable) return
    try {
      setDeletingTable(true)
      await apiRequest(`/admin/operations/tables/${confirmTable.id}`, { method: 'DELETE', isAdmin: true })
      setConfirmTable(null)
      await load()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeletingTable(false)
    }
  }

  if (loading) {
    return (
      <div style={{ padding: '48px 20px', textAlign: 'center', color: '#667085', fontWeight: 600 }}>
        Loading operations control...
      </div>
    )
  }

  const profit = data?.profit || {}
  const makingAndParcel = Number(profit.makingCost || 0) + Number(profit.parcelCost || 0)
  const grossProfit = profit.grossProfit !== undefined ? profit.grossProfit : (Number(profit.revenue || 0) - makingAndParcel)
  const netProfit = profit.estimatedProfit || 0

  const actionTiles = [
    {
      id: 'table',
      title: 'Add Table',
      sub: `${(data?.tables || []).length} tables active`,
      icon: Armchair,
      tint: '#FFF7F2',
      color: '#FF6B00',
    },
    {
      id: 'expense',
      title: 'Add Expense',
      sub: 'Rent, salary, petrol & bills',
      icon: Receipt,
      tint: '#FEF2F2',
      color: '#DC2626',
    },
    {
      id: 'purchase',
      title: 'Purchase Entry',
      sub: 'Add stock & vendor invoice',
      icon: PackagePlus,
      tint: '#ECFDF3',
      color: '#16A34A',
    },
    {
      id: 'wastage',
      title: 'Wastage Entry',
      sub: 'Log spoiled / damaged items',
      icon: Trash2,
      tint: '#FEF3C7',
      color: '#D97706',
    },
    {
      id: 'shift',
      title: 'Shift Handover',
      sub: `${openShifts.length} open shift${openShifts.length === 1 ? '' : 's'}`,
      icon: Clock,
      tint: '#EEF2FF',
      color: '#4F46E5',
    },
    {
      id: 'feedback',
      title: 'Customer Feedback',
      sub: 'Record rating & review',
      icon: MessageSquareHeart,
      tint: '#FDF2F8',
      color: '#DB2777',
    },
  ]

  const allLogs = [
    ...(data?.purchases || []).map((p) => ({
      type: 'Purchase',
      details: `${p.material?.name || p.material_id} from ${p.vendor || '-'}`,
      amount: `${p.quantity} ${p.material?.unit || ''} / ${formatPrice(p.total_cost || 0)}`,
      time: p.purchased_at,
    })),
    ...(data?.wastage || []).map((w) => ({
      type: 'Wastage',
      details: `${w.material?.name || w.material_id}: ${w.reason || '-'}`,
      amount: `${w.quantity} ${w.material?.unit || ''}`,
      time: w.wasted_at,
    })),
    ...(data?.expenses || []).map((e) => ({
      type: 'Expense',
      details: `${e.category} (${e.paid_by})${e.notes ? ` — ${e.notes}` : ''}`,
      amount: formatPrice(e.amount || 0),
      time: e.created_at,
    })),
    ...(data?.feedback || []).map((f) => ({
      type: 'Feedback',
      details: `${f.customer_name}: ${f.feedback || '-'}`,
      amount: `${f.rating} ★`,
      time: f.created_at,
    })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time))

  const visibleLogs = (logFilter === 'ALL' ? allLogs : allLogs.filter((r) => r.type === logFilter)).slice(0, 30)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* ─── TOP BAR ─── */}
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Operations Control</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Tables, Expenses, Costing &amp; Profit</div>
        </div>
        <div className="pos-topbar__actions">
          <button type="button" className="pos-action-pill pos-action-pill--primary" onClick={() => setActiveModal('expense')}>
            <Plus size={14} /> Add Expense
          </button>
          <button type="button" className="pos-action-pill" onClick={() => setActiveModal('table')}>
            <Plus size={14} /> Add Table
          </button>
          <button type="button" className="pos-action-pill" onClick={load}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>⚠️ {error}</span>
          <button type="button" className="pos-action-pill" onClick={load}>Retry</button>
        </div>
      )}

      {/* ─── TODAY'S REVENUE, COST, GROSS PROFIT & NET PROFIT GRID ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px' }}>
        {[
          ['Today Revenue', formatPrice(profit.revenue || 0), '#16A34A', `${profit.unitsSold || 0} units sold`],
          ['Making & Parcel Cost', formatPrice(makingAndParcel), '#D97706', `Making ${formatPrice(profit.makingCost || 0)} • Parcel ${formatPrice(profit.parcelCost || 0)}`],
          ['Gross Profit', formatPrice(grossProfit), grossProfit >= 0 ? '#0F172A' : '#DC2626', 'Revenue − Item & Parcel Cost'],
          ['Operating Expenses', formatPrice(profit.expenses || 0), '#DC2626', `Purchases ${formatPrice(profit.purchases || 0)}`],
          ['Net Profit', formatPrice(netProfit), netProfit >= 0 ? '#16A34A' : '#DC2626', 'Gross Profit − Expenses'],
        ].map(([label, value, color, sub]) => (
          <div key={label} className="admin-card" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '11.5px', color: '#667085', fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: '1.4rem', color, fontWeight: 800, marginTop: '4px' }}>{value}</div>
            <div style={{ fontSize: '11px', color: '#98A2B3', marginTop: '4px' }}>{sub}</div>
          </div>
        ))}
      </div>

      {/* ─── QUICK ACTION BUTTON GRID (CLICK TO OPEN FORM MODAL) ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
        {actionTiles.map((tile) => {
          const Icon = tile.icon
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setActiveModal(tile.id)}
              className="admin-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '14px 16px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'transform 0.14s, border-color 0.14s, box-shadow 0.14s',
              }}
            >
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: tile.tint, color: tile.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={20} strokeWidth={2.2} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#101828' }}>{tile.title}</div>
                <div style={{ fontSize: '11.5px', color: '#667085', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {tile.sub}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* ─── 2-COLUMN GRID: FLOOR TABLES + RECENT OPERATIONS LOGS ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '16px', alignItems: 'start' }}>
        {/* Floor Tables Grid */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Floor Tables</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Tap status or clear table after billing</span>
            </div>
            <button type="button" className="pos-action-pill pos-action-pill--primary" style={{ padding: '6px 12px', fontSize: '11.5px' }} onClick={() => setActiveModal('table')}>
              <Plus size={13} /> New Table
            </button>
          </div>

          {(data?.tables || []).length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', background: '#F9FAFB', borderRadius: '12px', color: '#667085', fontSize: '13px' }}>
              No tables added yet. Click <strong>New Table</strong> to create your floor plan.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px', maxHeight: '380px', overflowY: 'auto', paddingRight: '2px' }}>
              {(data?.tables || []).map((table) => {
                const isEmpty = table.status === 'EMPTY'
                return (
                  <div
                    key={table.id}
                    style={{
                      border: isEmpty ? '1px solid #EAECF0' : '1.5px solid #FF6B00',
                      borderRadius: '12px',
                      padding: '12px',
                      background: isEmpty ? '#FFFFFF' : '#FFF7F2',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '13.5px', color: '#101828' }}>{table.name}</strong>
                      <span style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>{table.capacity} seats</span>
                    </div>

                    <select
                      className="form-input"
                      value={table.status}
                      onChange={(e) => patch(`/admin/operations/tables/${table.id}`, { status: e.target.value })}
                      style={{ padding: '6px 8px', fontSize: '12px', background: '#FFFFFF' }}
                    >
                      <option value="EMPTY">Empty</option>
                      <option value="OCCUPIED">Occupied</option>
                      <option value="BILL_PENDING">Bill Pending</option>
                      <option value="RESERVED">Reserved</option>
                    </select>

                    <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                      <button
                        type="button"
                        className="pos-action-pill"
                        style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '11px' }}
                        onClick={() => patch(`/admin/operations/tables/${table.id}`, { status: 'EMPTY', activeOrderId: '' })}
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        className="pos-action-pill"
                        style={{ padding: '5px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                        onClick={() => removeTable(table)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Recent Operations Logs */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Recent Operations Logs</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Expenses, purchases, wastage &amp; feedback</span>
            </div>
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {['ALL', 'Expense', 'Purchase', 'Wastage', 'Feedback'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLogFilter(tab)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '8px',
                    border: logFilter === tab ? '1px solid #FF6B00' : '1px solid #EAECF0',
                    background: logFilter === tab ? '#FF6B00' : '#FFFFFF',
                    color: logFilter === tab ? '#FFFFFF' : '#475467',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="table-responsive admin-scroll-panel admin-scroll-panel--md">
            <table className="admin-table" style={{ margin: 0, minWidth: '480px' }}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Details</th>
                  <th>Amount / Qty</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '28px', color: '#667085' }}>
                      No logs recorded for this filter yet.
                    </td>
                  </tr>
                ) : (
                  visibleLogs.map((row, idx) => (
                    <tr key={`${row.type}-${idx}`}>
                      <td>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: row.type === 'Expense' ? '#FEF2F2' : row.type === 'Purchase' ? '#ECFDF3' : row.type === 'Wastage' ? '#FEF3C7' : '#EEF2FF',
                            color: row.type === 'Expense' ? '#DC2626' : row.type === 'Purchase' ? '#15803D' : row.type === 'Wastage' ? '#B45309' : '#4F46E5',
                          }}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'normal', minWidth: '160px' }}>{row.details}</td>
                      <td style={{ fontWeight: 700 }}>{row.amount}</td>
                      <td style={{ fontSize: '11.5px', color: '#667085', whiteSpace: 'nowrap' }}>
                        {new Date(row.time).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* ─── FORM MODALS ─── */}
      {activeModal && (
        <div className="pos-pay-overlay">
          <div className="pos-pay-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                {activeModal === 'table' && '🪑 Add New Floor Table'}
                {activeModal === 'expense' && '💸 Record Store Expense'}
                {activeModal === 'purchase' && '📦 Purchase Entry (Stock In)'}
                {activeModal === 'wastage' && '🗑️ Record Wastage (Stock Out)'}
                {activeModal === 'shift' && '🧑‍💼 Cashier Shift Handover'}
                {activeModal === 'feedback' && '⭐ Customer Feedback'}
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            {activeModal === 'table' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit('/admin/operations/tables', tableForm, () => setTableForm({ name: '', capacity: 2, notes: '' }))
                }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div>
                  <label className="form-label">Table Name *</label>
                  <input className="form-input" placeholder="e.g. Table 1 or VIP-1" value={tableForm.name} onChange={(e) => setTableForm((p) => ({ ...p, name: e.target.value }))} required />
                </div>
                <div>
                  <label className="form-label">Seating Capacity</label>
                  <input className="form-input" type="number" min="1" value={tableForm.capacity} onChange={(e) => setTableForm((p) => ({ ...p, capacity: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">Notes (Optional)</label>
                  <input className="form-input" placeholder="Window side, AC section..." value={tableForm.notes} onChange={(e) => setTableForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
                <button className="pos-btn pos-btn--orange" type="submit" style={{ padding: '12px' }}>Save Table</button>
              </form>
            )}

            {activeModal === 'expense' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const finalCategory = expenseForm.category === 'Other (Custom)'
                    ? (expenseForm.customCategory.trim() || 'Miscellaneous')
                    : expenseForm.category
                  submit(
                    '/admin/operations/expenses',
                    {
                      date: expenseForm.date,
                      category: finalCategory,
                      amount: expenseForm.amount,
                      paidBy: expenseForm.paidBy,
                      notes: expenseForm.notes,
                    },
                    () => setExpenseForm({ date: today(), category: EXPENSE_CATEGORIES[0], customCategory: '', amount: '', paidBy: 'CASH', notes: '' })
                  )
                }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div>
                  <label className="form-label">Expense Date</label>
                  <input className="form-input" type="date" value={expenseForm.date} onChange={(e) => setExpenseForm((p) => ({ ...p, date: e.target.value }))} required />
                </div>
                <div>
                  <label className="form-label">Expense Category *</label>
                  <select
                    className="form-input"
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                {expenseForm.category === 'Other (Custom)' && (
                  <div>
                    <label className="form-label">Custom Category Name *</label>
                    <input
                      className="form-input"
                      placeholder="Enter custom category..."
                      value={expenseForm.customCategory}
                      onChange={(e) => setExpenseForm((p) => ({ ...p, customCategory: e.target.value }))}
                      required
                    />
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label">Amount (₹) *</label>
                    <input className="form-input" type="number" min="0" step="0.01" placeholder="e.g. 500" value={expenseForm.amount} onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">Paid By</label>
                    <select className="form-input" value={expenseForm.paidBy} onChange={(e) => setExpenseForm((p) => ({ ...p, paidBy: e.target.value }))}>
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">CARD</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label">Notes (Optional)</label>
                  <input className="form-input" placeholder="Details or bill reference" value={expenseForm.notes} onChange={(e) => setExpenseForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
                <button className="pos-btn pos-btn--orange" type="submit" style={{ padding: '12px' }}>Save Expense</button>
              </form>
            )}

            {activeModal === 'purchase' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit('/admin/operations/purchases', purchaseForm, () => setPurchaseForm((p) => ({ ...p, vendor: '', invoiceNo: '', quantity: '', unitCost: '' })))
                }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div>
                  <label className="form-label">Raw Material *</label>
                  <select className="form-input" value={purchaseForm.materialId} onChange={(e) => setPurchaseForm((p) => ({ ...p, materialId: e.target.value }))} required>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label">Vendor</label>
                    <input className="form-input" placeholder="Supplier name" value={purchaseForm.vendor} onChange={(e) => setPurchaseForm((p) => ({ ...p, vendor: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Invoice No</label>
                    <input className="form-input" placeholder="INV-..." value={purchaseForm.invoiceNo} onChange={(e) => setPurchaseForm((p) => ({ ...p, invoiceNo: e.target.value }))} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label">Quantity *</label>
                    <input className="form-input" type="number" min="0" step="0.001" placeholder="Qty" value={purchaseForm.quantity} onChange={(e) => setPurchaseForm((p) => ({ ...p, quantity: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">Unit Cost (₹)</label>
                    <input className="form-input" type="number" min="0" step="0.01" placeholder="Cost per unit" value={purchaseForm.unitCost} onChange={(e) => setPurchaseForm((p) => ({ ...p, unitCost: e.target.value }))} />
                  </div>
                </div>
                <button className="pos-btn pos-btn--green" type="submit" style={{ padding: '12px' }}>Save Purchase &amp; Increase Stock</button>
              </form>
            )}

            {activeModal === 'wastage' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit('/admin/operations/wastage', wastageForm, () => setWastageForm((p) => ({ ...p, quantity: '', reason: '' })))
                }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div>
                  <label className="form-label">Raw Material *</label>
                  <select className="form-input" value={wastageForm.materialId} onChange={(e) => setWastageForm((p) => ({ ...p, materialId: e.target.value }))} required>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Wasted Quantity *</label>
                  <input className="form-input" type="number" min="0" step="0.001" placeholder="e.g. 1.5" value={wastageForm.quantity} onChange={(e) => setWastageForm((p) => ({ ...p, quantity: e.target.value }))} required />
                </div>
                <div>
                  <label className="form-label">Reason</label>
                  <input className="form-input" placeholder="Expired, spilled, damaged..." value={wastageForm.reason} onChange={(e) => setWastageForm((p) => ({ ...p, reason: e.target.value }))} />
                </div>
                <button className="pos-btn pos-btn--orange" type="submit" style={{ padding: '12px' }}>Save Wastage &amp; Reduce Stock</button>
              </form>
            )}

            {activeModal === 'shift' && (
              <div style={{ display: 'grid', gap: '16px' }}>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    submit('/admin/operations/shifts', shiftForm, () => setShiftForm({ staffName: '', openingCash: '' }))
                  }}
                  style={{ display: 'grid', gap: '10px', paddingBottom: '14px', borderBottom: '1px solid #EAECF0' }}
                >
                  <strong style={{ fontSize: '13px', color: '#101828' }}>Open New Shift</strong>
                  <input className="form-input" placeholder="Cashier / Staff name" value={shiftForm.staffName} onChange={(e) => setShiftForm((p) => ({ ...p, staffName: e.target.value }))} required />
                  <input className="form-input" type="number" min="0" placeholder="Opening cash (₹)" value={shiftForm.openingCash} onChange={(e) => setShiftForm((p) => ({ ...p, openingCash: e.target.value }))} />
                  <button className="pos-btn pos-btn--navy" type="submit">Open Shift</button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    patch(`/admin/operations/shifts/${closeShiftForm.shiftId}/close`, closeShiftForm, true)
                  }}
                  style={{ display: 'grid', gap: '10px' }}
                >
                  <strong style={{ fontSize: '13px', color: '#101828' }}>Close Active Shift</strong>
                  <select className="form-input" value={closeShiftForm.shiftId} onChange={(e) => setCloseShiftForm((p) => ({ ...p, shiftId: e.target.value }))}>
                    {openShifts.length === 0 && <option value="">No open shift</option>}
                    {openShifts.map((s) => (
                      <option key={s.id} value={s.id}>{s.staff_name}</option>
                    ))}
                  </select>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {['cashSales', 'upiSales', 'cardSales', 'expenses', 'closingCash'].map((key) => (
                      <input key={key} className="form-input" type="number" min="0" placeholder={key.replace(/[A-Z]/g, ' $&')} value={closeShiftForm[key]} onChange={(e) => setCloseShiftForm((p) => ({ ...p, [key]: e.target.value }))} />
                    ))}
                  </div>
                  <button className="pos-btn pos-btn--orange" type="submit" disabled={!closeShiftForm.shiftId}>Close Shift</button>
                </form>
              </div>
            )}

            {activeModal === 'feedback' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit('/admin/operations/feedback', feedbackForm, () => setFeedbackForm({ customerName: '', mobile: '', rating: 5, feedback: '' }))
                }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div>
                  <label className="form-label">Customer Name</label>
                  <input className="form-input" placeholder="Customer name" value={feedbackForm.customerName} onChange={(e) => setFeedbackForm((p) => ({ ...p, customerName: e.target.value }))} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="form-label">Mobile (Optional)</label>
                    <input className="form-input" placeholder="Mobile" value={feedbackForm.mobile} onChange={(e) => setFeedbackForm((p) => ({ ...p, mobile: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Rating</label>
                    <select className="form-input" value={feedbackForm.rating} onChange={(e) => setFeedbackForm((p) => ({ ...p, rating: e.target.value }))}>
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{r} Stars</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label">Feedback</label>
                  <textarea className="form-input" rows={3} placeholder="Customer comments..." value={feedbackForm.feedback} onChange={(e) => setFeedbackForm((p) => ({ ...p, feedback: e.target.value }))} />
                </div>
                <button className="pos-btn pos-btn--orange" type="submit" style={{ padding: '12px' }}>Save Feedback</button>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmTable)}
        title="Delete Table"
        message={confirmTable ? `Delete ${confirmTable.name}?` : ''}
        loading={deletingTable}
        onCancel={() => setConfirmTable(null)}
        onConfirm={executeRemoveTable}
      />
    </div>
  )
}
