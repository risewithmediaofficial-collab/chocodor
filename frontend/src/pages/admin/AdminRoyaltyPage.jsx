import { useState, useEffect } from 'react'
import { apiRequest } from '../../api/client'
import { formatISTDateTime } from '../../utils/dateTime'
import ConfirmModal from '../../components/ConfirmModal'

export default function AdminRoyaltyPage() {
  const [transactions, setTransactions] = useState([])
  const [confirmTx, setConfirmTx] = useState(null)
  const [deletingTx, setDeletingTx] = useState(false)
  const [editingTx, setEditingTx] = useState(null)
  const [editForm, setEditForm] = useState({ amount: 0, direction: 'CREDIT', type: 'MANUAL_ADJUSTMENT', reason: '' })
  const [savingEdit, setSavingEdit] = useState(false)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [directionFilter, setDirectionFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const loadTransactions = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (directionFilter) params.append('direction', directionFilter)
      if (typeFilter) params.append('type', typeFilter)

      const data = await apiRequest(`/admin/royalty/transactions?${params.toString()}`, { isAdmin: true })
      setTransactions(data.transactions || [])
    } catch (err) {
      console.error('Failed to load transactions:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleEditTransaction = (tx) => {
    setEditingTx(tx)
    setEditForm({
      amount: Number(tx.amount || 0),
      direction: tx.direction || 'CREDIT',
      type: tx.type || 'MANUAL_ADJUSTMENT',
      reason: tx.reason || '',
    })
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingTx) return
    try {
      setSavingEdit(true)
      await apiRequest(`/admin/royalty/transactions/${editingTx.id || editingTx._id}`, {
        method: 'PUT',
        isAdmin: true,
        body: {
          amount: Number(editForm.amount || 0),
          direction: editForm.direction,
          type: editForm.type,
          reason: editForm.reason,
        },
      })
      setEditingTx(null)
      loadTransactions()
    } catch (err) {
      alert(`Save failed: ${err.message}`)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteTransaction = (tx) => {
    setConfirmTx(tx)
  }

  const executeDeleteTransaction = async () => {
    if (!confirmTx) return
    try {
      setDeletingTx(true)
      await apiRequest(`/admin/royalty/transactions/${confirmTx.id}`, {
        method: 'DELETE',
        isAdmin: true,
      })
      setConfirmTx(null)
      loadTransactions()
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeletingTx(false)
    }
  }

  useEffect(() => {
    loadTransactions()
  }, [directionFilter, typeFilter, search])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Loyalty Points Ledger &amp; Audit Trail</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Point Credits, Debits &amp; Redemptions</div>
        </div>
        <div className="pos-topbar__actions">
          <button type="button" className="pos-action-pill" onClick={loadTransactions}>
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="admin-card" style={{ padding: '14px 18px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search customer name, mobile or Loyalty ID..."
          style={{ flex: 1, minWidth: '240px', padding: '10px 16px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '13px', fontFamily: 'inherit' }}
        />

        <select
          value={directionFilter}
          onChange={(e) => setDirectionFilter(e.target.value)}
          style={{ padding: '10px 16px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '13px', fontFamily: 'inherit', background: '#FFFFFF' }}
        >
          <option value="">All Directions (Credit &amp; Debit)</option>
          <option value="CREDIT">Credits (+)</option>
          <option value="DEBIT">Debits (-)</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          style={{ padding: '10px 16px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '13px', fontFamily: 'inherit', background: '#FFFFFF' }}
        >
          <option value="">All Types</option>
          <option value="ORDER_EARN">Order Earn</option>
          <option value="REWARD_REDEEM">Reward Redemption</option>
          <option value="BONUS">Bonus</option>
          <option value="MANUAL_ADJUSTMENT">Manual Adjustment</option>
        </select>
      </div>

      {/* Table */}
      <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg" style={{ background: '#FFFFFF', borderRadius: '20px', border: '1px solid rgba(61,37,30,0.1)' }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading audit trail...</div>
        ) : transactions.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>No ledger records found.</div>
        ) : (
          <table className="admin-table" style={{ margin: 0, minWidth: '820px' }}>
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Customer</th>
                <th>Loyalty ID</th>
                <th>Type</th>
                <th>Reason / Reference</th>
                <th>Change</th>
                <th>Balance After</th>
                <th>Initiator</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {formatISTDateTime(tx.created_at)}
                  </td>
                  <td>
                    <strong>{tx.customer_name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.customer_mobile}</div>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--caramel)' }}>
                      {tx.royalty_id}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 8px', borderRadius: '6px', background: '#FAF0E4', color: 'var(--cocoa-dark)' }}>
                      {tx.type}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{tx.reason}</td>
                  <td style={{ fontWeight: 800, color: tx.direction === 'CREDIT' ? '#2E6F40' : '#BA1B1B' }}>
                    {tx.direction === 'CREDIT' ? `+${tx.amount}` : `-${tx.amount}`} PTS
                  </td>
                  <td style={{ fontWeight: 800 }}>{tx.balance_after} PTS</td>
                  <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.created_by}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn--sm"
                        style={{ padding: '4px 8px', fontSize: '11px', background: '#FBF3F5', color: '#5B2333', border: '1px solid #E6C5CE', fontWeight: 700 }}
                        onClick={() => handleEditTransaction(tx)}
                        title="Edit ledger record"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        style={{ padding: '4px 8px', fontSize: '11px', background: '#FDE8E8', color: '#BA1B1B', border: '1px solid rgba(186,27,27,0.2)' }}
                        onClick={() => handleDeleteTransaction(tx)}
                        title="Delete record from ledger"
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

      {editingTx && (
        <div className="pos-pay-overlay" onClick={() => !savingEdit && setEditingTx(null)}>
          <div className="pos-pay-modal" style={{ maxWidth: '420px', padding: '22px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                  Edit Ledger Entry
                </h3>
                <div style={{ fontSize: '12px', color: '#667085', marginTop: '2px' }}>
                  {editingTx.customer_name} ({editingTx.royalty_id || editingTx.customer_mobile})
                </div>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingTx(null)}
                style={{ border: 'none', background: '#F2F4F7', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="form-label">Direction</label>
                <select
                  className="form-input"
                  value={editForm.direction}
                  onChange={(e) => setEditForm((f) => ({ ...f, direction: e.target.value }))}
                >
                  <option value="CREDIT">CREDIT (+)</option>
                  <option value="DEBIT">DEBIT (-)</option>
                </select>
              </div>

              <div>
                <label className="form-label">Points Amount</label>
                <input
                  type="number"
                  min="0"
                  required
                  className="form-input"
                  value={editForm.amount}
                  onChange={(e) => setEditForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>

              <div>
                <label className="form-label">Type</label>
                <select
                  className="form-input"
                  value={editForm.type}
                  onChange={(e) => setEditForm((f) => ({ ...f, type: e.target.value }))}
                >
                  <option value="ORDER_EARN">ORDER_EARN</option>
                  <option value="REWARD_REDEEM">REWARD_REDEEM</option>
                  <option value="BONUS">BONUS</option>
                  <option value="MANUAL_ADJUSTMENT">MANUAL_ADJUSTMENT</option>
                </select>
              </div>

              <div>
                <label className="form-label">Reason / Reference</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={editForm.reason}
                  onChange={(e) => setEditForm((f) => ({ ...f, reason: e.target.value }))}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  disabled={savingEdit}
                  className="pos-action-pill"
                  style={{ justifyContent: 'center', padding: '10px' }}
                  onClick={() => setEditingTx(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="pos-btn pos-btn--orange"
                  style={{ padding: '10px', fontSize: '13px' }}
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmTx)}
        title="Delete Transaction"
        message="Are you sure you want to delete this transaction record from the ledger?"
        loading={deletingTx}
        onCancel={() => setConfirmTx(null)}
        onConfirm={executeDeleteTransaction}
      />
    </div>
  )
}
