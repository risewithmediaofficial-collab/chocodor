import { useEffect, useState } from 'react'
import {
  Armchair,
  Clock,
  MessageSquareHeart,
  PackagePlus,
  Pencil,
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
  const [editingEntry, setEditingEntry] = useState(null) // { type, id } | null
  const [expenseSearch, setExpenseSearch] = useState('')
  const [purchaseSearch, setPurchaseSearch] = useState('')
  const [confirmOpDelete, setConfirmOpDelete] = useState(null)
  const [deletingOp, setDeletingOp] = useState(false)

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

  const submit = async (endpoint, body, reset, method = 'POST') => {
    try {
      await apiRequest(endpoint, { method, isAdmin: true, body })
      if (reset) reset()
      setEditingEntry(null)
      setActiveModal(null)
      await load()
    } catch (err) {
      alert(err.message)
    }
  }

  const openNewModal = (type) => {
    setEditingEntry(null)
    setActiveModal(type)
  }

  const openEditModal = (type, item) => {
    setEditingEntry({ type, id: item.id })
    if (type === 'expense') {
      const isPreset = EXPENSE_CATEGORIES.includes(item.category)
      setExpenseForm({
        date: String(item.date || today()).slice(0, 10),
        category: isPreset ? item.category : 'Other (Custom)',
        customCategory: isPreset ? '' : item.category || '',
        amount: String(item.amount ?? ''),
        paidBy: item.paid_by || 'CASH',
        notes: item.notes || '',
      })
    } else if (type === 'purchase') {
      setPurchaseForm({
        materialId: item.material_id || materials[0]?.id || '',
        vendor: item.vendor || '',
        invoiceNo: item.invoice_no || '',
        quantity: String(item.quantity ?? ''),
        unitCost: String(item.unit_cost ?? ''),
      })
    } else if (type === 'wastage') {
      setWastageForm({
        materialId: item.material_id || materials[0]?.id || '',
        quantity: String(item.quantity ?? ''),
        reason: item.reason || '',
      })
    } else if (type === 'shift') {
      setShiftForm({
        staffName: item.staff_name || '',
        openingCash: String(item.opening_cash ?? ''),
      })
    } else if (type === 'feedback') {
      setFeedbackForm({
        customerName: item.customer_name || '',
        mobile: item.mobile || '',
        rating: Number(item.rating || 5),
        feedback: item.feedback || '',
      })
    }
    setActiveModal(type)
  }

  const executeOpDelete = async () => {
    if (!confirmOpDelete) return
    try {
      setDeletingOp(true)
      await apiRequest(confirmOpDelete.endpoint, { method: 'DELETE', isAdmin: true })
      setConfirmOpDelete(null)
      await load()
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeletingOp(false)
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

        {/* Separate Inline-Scrollable Dashboards for Purchases, Expenses, Wastage, Shifts & Feedback */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>📦 Purchases Dashboard</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>
                Total Purchases: <strong style={{ color: '#15803D' }}>{formatPrice((data.purchases || []).reduce((s, p) => s + Number(p.total_cost || 0), 0))}</strong> ({(data.purchases || []).length} entries)
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={purchaseSearch}
                onChange={(e) => setPurchaseSearch(e.target.value)}
                placeholder="Search material, vendor, invoice..."
                className="pos-search-input"
                style={{ padding: '6px 10px', fontSize: '12px', minWidth: '180px' }}
              />
              <button type="button" className="pos-btn pos-btn--green" style={{ padding: '6px 11px', fontSize: '11.5px' }} onClick={() => openNewModal('purchase')}>
                + Purchase
              </button>
            </div>
          </div>

          <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
            <table className="admin-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Vendor / Invoice</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const q = purchaseSearch.trim().toLowerCase()
                  const list = (data.purchases || []).filter((p) =>
                    !q ||
                    String(p.material?.name || '').toLowerCase().includes(q) ||
                    String(p.vendor || '').toLowerCase().includes(q) ||
                    String(p.invoice_no || '').toLowerCase().includes(q)
                  )
                  if (list.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: '#667085' }}>
                          No purchase entries found.
                        </td>
                      </tr>
                    )
                  }
                  return list.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.material?.name || 'Material'}</strong></td>
                      <td style={{ fontSize: '12px', color: '#475467' }}>
                        {p.vendor || 'Direct'}{p.invoice_no ? ` • ${p.invoice_no}` : ''}
                      </td>
                      <td>{p.quantity} {p.material?.unit || ''}</td>
                      <td style={{ fontWeight: 700 }}>{formatPrice(p.total_cost)}</td>
                      <td style={{ fontSize: '11.5px', color: '#667085', whiteSpace: 'nowrap' }}>
                        {new Date(p.purchased_at).toLocaleDateString()}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => openEditModal('purchase', p)}>
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                            onClick={() => setConfirmOpDelete({
                              title: 'Delete Purchase Entry',
                              message: `Delete purchase of ${p.quantity} ${p.material?.unit || ''} ${p.material?.name || 'material'} (${formatPrice(p.total_cost)})? Stock will be adjusted.`,
                              endpoint: `/admin/operations/purchases/${p.id}`,
                            })}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                })()}
              </tbody>
            </table>
          </div>
        </section>

        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>💸 Expenses Dashboard</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>
                Total Expenses: <strong style={{ color: '#DC2626' }}>{formatPrice((data.expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0))}</strong> ({(data.expenses || []).length} entries)
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
                placeholder="Search category, notes..."
                className="pos-search-input"
                style={{ padding: '6px 10px', fontSize: '12px', minWidth: '170px' }}
              />
              <button type="button" className="pos-btn pos-btn--orange" style={{ padding: '6px 11px', fontSize: '11.5px' }} onClick={() => openNewModal('expense')}>
                + Expense
              </button>
            </div>
          </div>

          <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
            <table className="admin-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Paid By</th>
                  <th>Notes</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const q = expenseSearch.trim().toLowerCase()
                  const list = (data.expenses || []).filter((e) =>
                    !q ||
                    String(e.category || '').toLowerCase().includes(q) ||
                    String(e.notes || '').toLowerCase().includes(q) ||
                    String(e.paid_by || '').toLowerCase().includes(q)
                  )
                  if (list.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: '#667085' }}>
                          No expenses recorded yet.
                        </td>
                      </tr>
                    )
                  }
                  return list.map((exp) => (
                    <tr key={exp.id}>
                      <td style={{ fontSize: '11.5px', color: '#667085', whiteSpace: 'nowrap' }}>{exp.date}</td>
                      <td><strong>{exp.category}</strong></td>
                      <td>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#F2F4F7', color: '#344054' }}>
                          {exp.paid_by || 'CASH'}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: '#475467', whiteSpace: 'normal', maxWidth: '180px' }}>{exp.notes || '—'}</td>
                      <td style={{ fontWeight: 700, color: '#DC2626' }}>{formatPrice(exp.amount)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => openEditModal('expense', exp)}>
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                            onClick={() => setConfirmOpDelete({
                              title: 'Delete Expense',
                              message: `Delete expense "${exp.category}" (${formatPrice(exp.amount)})?`,
                              endpoint: `/admin/operations/expenses/${exp.id}`,
                            })}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                })()}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Wastage, Shift Handovers & Customer Feedback Dashboards (Inline Scroll, Responsive Grid) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
        {/* Wastage Log Dashboard */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>🗑️ Wastage Log</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>{(data.wastage || []).length} entries</span>
            </div>
            <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => openNewModal('wastage')}>
              + Wastage
            </button>
          </div>
          <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
            <table className="admin-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Qty</th>
                  <th>Reason</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data.wastage || []).length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '22px', color: '#667085' }}>No wastage logged.</td></tr>
                ) : (
                  (data.wastage || []).map((w) => (
                    <tr key={w.id}>
                      <td><strong>{w.material?.name || 'Material'}</strong></td>
                      <td>{w.quantity} {w.material?.unit || ''}</td>
                      <td style={{ fontSize: '12px', color: '#475467' }}>{w.reason || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => openEditModal('wastage', w)}>
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                            onClick={() => setConfirmOpDelete({
                              title: 'Delete Wastage Entry',
                              message: `Delete wastage entry for ${w.material?.name || 'material'} (${w.quantity})? Stock will be restored.`,
                              endpoint: `/admin/operations/wastage/${w.id}`,
                            })}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cashier Shifts Dashboard */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>🧑‍💼 Cashier Shifts</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>{openShifts.length} open • {(data.shifts || []).length} total</span>
            </div>
            <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => openNewModal('shift')}>
              + Shift
            </button>
          </div>
          <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
            <table className="admin-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Opening</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data.shifts || []).length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '22px', color: '#667085' }}>No cashier shifts recorded.</td></tr>
                ) : (
                  (data.shifts || []).map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.staff_name}</strong></td>
                      <td>{formatPrice(s.opening_cash)}</td>
                      <td>
                        <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: s.status === 'OPEN' ? '#ECFDF3' : '#F2F4F7', color: s.status === 'OPEN' ? '#15803D' : '#475467' }}>
                          {s.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => openEditModal('shift', s)}>
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                            onClick={() => setConfirmOpDelete({
                              title: 'Delete Shift',
                              message: `Delete cashier shift for "${s.staff_name}"?`,
                              endpoint: `/admin/operations/shifts/${s.id}`,
                            })}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Customer Feedback Dashboard */}
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>⭐ Customer Feedback</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>{(data.feedback || []).length} reviews</span>
            </div>
            <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => openNewModal('feedback')}>
              + Feedback
            </button>
          </div>
          <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
            <table className="admin-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data.feedback || []).length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '22px', color: '#667085' }}>No customer feedback yet.</td></tr>
                ) : (
                  (data.feedback || []).map((f) => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.customer_name || 'Guest'}</strong>
                        {f.mobile && <div style={{ fontSize: '11px', color: '#667085' }}>{f.mobile}</div>}
                      </td>
                      <td style={{ fontWeight: 800, color: '#D97706' }}>{f.rating}★</td>
                      <td style={{ fontSize: '12px', color: '#475467', whiteSpace: 'normal', maxWidth: '180px' }}>{f.feedback || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => openEditModal('feedback', f)}>
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            className="pos-action-pill"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626' }}
                            onClick={() => setConfirmOpDelete({
                              title: 'Delete Feedback',
                              message: `Delete feedback from "${f.customer_name || 'Guest'}"?`,
                              endpoint: `/admin/operations/feedback/${f.id}`,
                            })}
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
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
                {activeModal === 'expense' && (editingEntry?.type === 'expense' ? '✏️ Edit Store Expense' : '💸 Record Store Expense')}
                {activeModal === 'purchase' && (editingEntry?.type === 'purchase' ? '✏️ Edit Purchase Entry' : '📦 Purchase Entry (Stock In)')}
                {activeModal === 'wastage' && (editingEntry?.type === 'wastage' ? '✏️ Edit Wastage Entry' : '🗑️ Record Wastage (Stock Out)')}
                {activeModal === 'shift' && (editingEntry?.type === 'shift' ? '✏️ Edit Cashier Shift' : '🧑‍💼 Cashier Shift Handover')}
                {activeModal === 'feedback' && (editingEntry?.type === 'feedback' ? '✏️ Edit Customer Feedback' : '⭐ Customer Feedback')}
              </h3>
              <button type="button" onClick={() => { setActiveModal(null); setEditingEntry(null) }} style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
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
                  const isEdit = editingEntry?.type === 'expense'
                  submit(
                    isEdit ? `/admin/operations/expenses/${editingEntry.id}` : '/admin/operations/expenses',
                    {
                      date: expenseForm.date,
                      category: finalCategory,
                      amount: expenseForm.amount,
                      paidBy: expenseForm.paidBy,
                      notes: expenseForm.notes,
                    },
                    () => setExpenseForm({ date: today(), category: EXPENSE_CATEGORIES[0], customCategory: '', amount: '', paidBy: 'CASH', notes: '' }),
                    isEdit ? 'PUT' : 'POST'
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
                  const isEdit = editingEntry?.type === 'purchase'
                  submit(
                    isEdit ? `/admin/operations/purchases/${editingEntry.id}` : '/admin/operations/purchases',
                    purchaseForm,
                    () => setPurchaseForm((p) => ({ ...p, vendor: '', invoiceNo: '', quantity: '', unitCost: '' })),
                    isEdit ? 'PUT' : 'POST'
                  )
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
                  const isEdit = editingEntry?.type === 'wastage'
                  submit(
                    isEdit ? `/admin/operations/wastage/${editingEntry.id}` : '/admin/operations/wastage',
                    wastageForm,
                    () => setWastageForm((p) => ({ ...p, quantity: '', reason: '' })),
                    isEdit ? 'PUT' : 'POST'
                  )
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
                    const isEdit = editingEntry?.type === 'shift'
                    submit(
                      isEdit ? `/admin/operations/shifts/${editingEntry.id}` : '/admin/operations/shifts',
                      shiftForm,
                      () => setShiftForm({ staffName: '', openingCash: '' }),
                      isEdit ? 'PUT' : 'POST'
                    )
                  }}
                  style={{ display: 'grid', gap: '10px', paddingBottom: '14px', borderBottom: '1px solid #EAECF0' }}
                >
                  <strong style={{ fontSize: '13px', color: '#101828' }}>{editingEntry?.type === 'shift' ? 'Edit Shift' : 'Open New Shift'}</strong>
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
                  const isEdit = editingEntry?.type === 'feedback'
                  submit(
                    isEdit ? `/admin/operations/feedback/${editingEntry.id}` : '/admin/operations/feedback',
                    feedbackForm,
                    () => setFeedbackForm({ customerName: '', mobile: '', rating: 5, feedback: '' }),
                    isEdit ? 'PUT' : 'POST'
                  )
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

      <ConfirmModal
        open={Boolean(confirmOpDelete)}
        title={confirmOpDelete?.title || 'Confirm Delete'}
        message={confirmOpDelete?.message || ''}
        loading={deletingOp}
        onCancel={() => setConfirmOpDelete(null)}
        onConfirm={executeOpDelete}
      />
    </div>
  )
}
