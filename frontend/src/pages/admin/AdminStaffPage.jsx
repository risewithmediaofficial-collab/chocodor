import { useEffect, useState } from 'react'
import { Calendar, CheckCircle2, Clock, Download, Plus, RefreshCw, UserPlus, X } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import ConfirmModal from '../../components/ConfirmModal'

const PERMISSIONS = [
  ['dashboard', 'Dashboard'],
  ['pos', 'POS / Billing'],
  ['hold-bills', 'Hold Bills'],
  ['stock', 'Stock'],
  ['orders', 'Live Orders'],
  ['kot', 'KOT Kitchen'],
  ['operations', 'Operations'],
  ['products', 'Products'],
  ['customers', 'Customers'],
  ['royalty', 'Loyalty Ledger'],
  ['rewards', 'Rewards'],
  ['reports', 'Reports'],
  ['settings', 'Settings'],
]

const ROLES = ['ADMIN', 'BILLING_STAFF', 'KITCHEN_STAFF']

const isAdminRole = (role) => role === 'SUPER_ADMIN' || role === 'ADMIN'

function formatHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return '—'
  const diffMs = new Date(checkOut) - new Date(checkIn)
  if (diffMs <= 0) return '—'
  const mins = Math.floor(diffMs / 60000)
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return `${hrs}h ${rem}m`
}

const STATUS_BADGE = {
  PRESENT: { bg: '#ECFDF3', color: '#15803D', label: 'Present' },
  HALF_DAY: { bg: '#FEF3C7', color: '#B45309', label: 'Half Day' },
  ABSENT: { bg: '#FEF2F2', color: '#DC2626', label: 'Absent' },
  LEAVE: { bg: '#EEF2FF', color: '#4F46E5', label: 'Leave' },
}

export default function AdminStaffPage() {
  const [data, setData] = useState({ staff: [], attendance: [], today: new Date().toISOString().slice(0, 10) })
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10))
  const [activeTab, setActiveTab] = useState('DAILY') // 'DAILY' | 'HISTORY'
  const [historyStaffFilter, setHistoryStaffFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [staffModalOpen, setStaffModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'BILLING_STAFF',
    permissions: ['dashboard', 'pos', 'orders'],
  })

  useBodyScrollLock(staffModalOpen)

  const load = async (dateOverride = selectedDate) => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (dateOverride) params.append('date', dateOverride)
      const res = await apiRequest(`/admin/staff?${params.toString()}`, { isAdmin: true })
      if (res) {
        setData({
          staff: Array.isArray(res.staff) ? res.staff : [],
          attendance: Array.isArray(res.attendance) ? res.attendance : [],
          today: res.today || dateOverride,
        })
      }
    } catch (err) {
      console.error('Staff load failed:', err)
      setError(err.message || 'Staff load failed')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(selectedDate)
  }, [selectedDate])

  const togglePermission = (key) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((item) => item !== key)
        : [...prev.permissions, key],
    }))
  }

  const openCreateModal = () => {
    setEditingId(null)
    setForm({ name: '', email: '', phone: '', password: '', role: 'BILLING_STAFF', permissions: ['dashboard', 'pos', 'orders'] })
    setStaffModalOpen(true)
  }

  const editStaff = (staff) => {
    setEditingId(staff.id)
    setForm({
      name: staff.name,
      email: staff.email,
      phone: staff.phone || '',
      password: '',
      role: staff.role,
      permissions: staff.permissions?.includes('*') ? PERMISSIONS.map(([key]) => key) : staff.permissions || ['dashboard'],
    })
    setStaffModalOpen(true)
  }

  const saveStaff = async (e) => {
    e.preventDefault()
    try {
      const payload = { ...form, permissions: form.role === 'SUPER_ADMIN' ? ['*'] : form.permissions }
      if (editingId) {
        await apiRequest(`/admin/staff/${editingId}`, { method: 'PATCH', isAdmin: true, body: payload })
      } else {
        await apiRequest('/admin/staff', { method: 'POST', isAdmin: true, body: payload })
      }
      setStaffModalOpen(false)
      await load()
    } catch (err) {
      alert(err.message)
    }
  }

  const [confirmStaff, setConfirmStaff] = useState(null)
  const [deactivatingStaff, setDeactivatingStaff] = useState(false)

  const deactivateStaff = (staff) => {
    setConfirmStaff({ staff, permanent: !staff.isActive })
  }

  const executeDeactivateStaff = async () => {
    if (!confirmStaff) return
    try {
      setDeactivatingStaff(true)
      const q = confirmStaff.permanent ? '?permanent=1' : ''
      await apiRequest(`/admin/staff/${confirmStaff.staff.id}${q}`, { method: 'DELETE', isAdmin: true })
      setConfirmStaff(null)
      await load()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeactivatingStaff(false)
    }
  }

  const exportAttendanceCSV = () => {
    const rows = (data.attendance || []).filter(
      (r) => historyStaffFilter === 'ALL' || r.staff_id === historyStaffFilter
    )
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const csvLines = [
      ['Date', 'Staff Name', 'Status', 'Check In', 'Check Out', 'Hours Worked', 'Notes'],
      ...rows.map((r) => [
        r.date,
        r.staff_name,
        r.status,
        r.check_in ? new Date(r.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-',
        r.check_out ? new Date(r.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-',
        formatHours(r.check_in, r.check_out),
        r.notes || '',
      ]),
    ]
    const csv = '\uFEFF' + csvLines.map((row) => row.map(esc).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chocodor_staff_attendance_${selectedDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div style={{ padding: '40px', textAlign: 'center', color: '#667085' }}>Loading staff &amp; attendance...</div>

  const staffList = data?.staff || []
  const trackableStaff = staffList.filter((s) => s.isActive && !isAdminRole(s.role))
  const trackableIds = new Set(trackableStaff.map((s) => s.id))
  const activeStaffCount = trackableStaff.length
  const attendanceByStaff = {}
  for (const row of data.attendance || []) {
    if (row.date === selectedDate && trackableIds.has(row.staff_id)) {
      attendanceByStaff[row.staff_id] = row
    }
  }

  const presentCount = Object.values(attendanceByStaff).filter((r) => r.status === 'PRESENT').length
  const halfDayCount = Object.values(attendanceByStaff).filter((r) => r.status === 'HALF_DAY').length
  const absentCount = Object.values(attendanceByStaff).filter((r) => r.status === 'ABSENT' || r.status === 'LEAVE').length
  const notMarkedCount = Math.max(0, activeStaffCount - presentCount - halfDayCount - absentCount)

  const filteredHistory = (data.attendance || []).filter(
    (r) => historyStaffFilter === 'ALL' || r.staff_id === historyStaffFilter
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* ─── TOP HEADER ─── */}
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Staff &amp; Attendance Management</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Daily Check-In / Out, Shift Status &amp; Staff Access</div>
        </div>
        <div className="pos-topbar__actions">
          <button type="button" className="pos-action-pill pos-action-pill--primary" onClick={openCreateModal}>
            <UserPlus size={14} /> Add Staff
          </button>
          <button type="button" className="pos-action-pill" onClick={exportAttendanceCSV}>
            <Download size={13} /> Export CSV
          </button>
          <button type="button" className="pos-action-pill" onClick={() => load(selectedDate)}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#DC2626', fontSize: '13px', fontWeight: 600 }}>⚠️ {error}</span>
          <button type="button" className="pos-action-pill" onClick={() => load(selectedDate)}>Retry</button>
        </div>
      )}

      {/* ─── DATE BAR & TAB SWITCHER ─── */}
      <div className="admin-card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Calendar size={15} color="#FF6B00" />
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#344054' }}>Attendance Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="form-input"
            style={{ width: 'auto', padding: '6px 10px', fontSize: '12.5px' }}
          />
          <button
            type="button"
            className="pos-action-pill"
            style={{ padding: '6px 10px', fontSize: '11.5px' }}
            onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
          >
            Today
          </button>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('DAILY')}
            className={`pos-action-pill ${activeTab === 'DAILY' ? 'pos-action-pill--primary' : ''}`}
          >
            <CheckCircle2 size={13} /> Daily Attendance ({activeStaffCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HISTORY')}
            className={`pos-action-pill ${activeTab === 'HISTORY' ? 'pos-action-pill--primary' : ''}`}
          >
            <Clock size={13} /> Attendance Log ({(data.attendance || []).length})
          </button>
        </div>
      </div>

      {/* ─── ATTENDANCE SUMMARY KPI CARDS ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
        {[
          ['Active Staff', activeStaffCount, '#101828'],
          ['Present', presentCount, '#16A34A'],
          ['Half Day', halfDayCount, '#D97706'],
          ['Absent / Leave', absentCount, '#DC2626'],
          ['Not Marked', notMarkedCount, '#667085'],
        ].map(([label, val, color]) => (
          <div key={label} className="admin-card" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#667085' }}>{label}</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color, marginTop: '4px' }}>{val}</div>
          </div>
        ))}
      </div>

      {activeTab === 'DAILY' ? (
        /* ─── DAILY ATTENDANCE & STAFF LIST ─── */
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ margin: 0 }}>Staff Attendance for {selectedDate}</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Attendance data recorded from staff logins (read-only view)</span>
            </div>
            <button type="button" className="pos-action-pill pos-action-pill--primary" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={openCreateModal}>
              <Plus size={13} /> Add New Staff
            </button>
          </div>

          <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg">
            <table className="admin-table" style={{ margin: 0, minWidth: '760px' }}>
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>In / Out Time</th>
                  <th>Hours</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((staff) => {
                  const adminExempt = isAdminRole(staff.role)
                  const att = adminExempt ? null : attendanceByStaff[staff.id]
                  const badge = att ? (STATUS_BADGE[att.status] || STATUS_BADGE.PRESENT) : null
                  return (
                    <tr key={staff.id} style={{ opacity: staff.isActive ? 1 : 0.55 }}>
                      <td>
                        <strong>{staff.name}</strong>
                        <div style={{ fontSize: '11px', color: '#667085' }}>{staff.email} {staff.phone ? `• ${staff.phone}` : ''}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#344054' }}>
                          {staff.role.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>
                        {adminExempt ? (
                          <span style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 600, background: '#EEF2FF', color: '#4F46E5' }}>
                            Admin (Exempt)
                          </span>
                        ) : badge ? (
                          <span style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>
                            {badge.label}
                          </span>
                        ) : (
                          <span style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 600, background: '#F2F4F7', color: '#667085' }}>
                            Not Marked
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                        {att ? (
                          <span>
                            <strong style={{ color: '#16A34A' }}>
                              {att.check_in ? new Date(att.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </strong>
                            {' → '}
                            <strong style={{ color: '#0F172A' }}>
                              {att.check_out ? new Date(att.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </strong>
                          </span>
                        ) : (
                          <span style={{ color: '#98A2B3' }}>—</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 700, fontSize: '12px' }}>{att ? formatHours(att.check_in, att.check_out) : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => editStaff(staff)}>
                            Edit
                          </button>
                          {staff.isActive ? (
                            <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px', color: '#DC2626', borderColor: '#FECACA' }} onClick={() => deactivateStaff(staff)}>
                              Deactivate
                            </button>
                          ) : (
                            <button type="button" className="pos-action-pill" style={{ padding: '5px 10px', fontSize: '11.5px', color: '#DC2626', borderColor: '#FECACA', background: '#FEF2F2' }} onClick={() => deactivateStaff(staff)}>
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* ─── ATTENDANCE HISTORY LOG ─── */
        <section className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div>
              <h3 style={{ margin: 0 }}>Attendance Register &amp; History</h3>
              <span style={{ fontSize: '12px', color: '#667085' }}>Recent check-ins, check-outs &amp; leave records</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <select
                className="pos-select"
                value={historyStaffFilter}
                onChange={(e) => setHistoryStaffFilter(e.target.value)}
                style={{ width: 'auto', padding: '7px 12px', fontSize: '12px' }}
              >
                <option value="ALL">All Staff Members</option>
                {staffList.filter((s) => !isAdminRole(s.role)).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg">
            <table className="admin-table" style={{ margin: 0, minWidth: '680px' }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Staff Name</th>
                  <th>Status</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Hours Worked</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: '#667085' }}>
                      No attendance records found.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((row) => {
                    const badge = STATUS_BADGE[row.status] || STATUS_BADGE.PRESENT
                    return (
                      <tr key={row.id}>
                        <td style={{ fontWeight: 700 }}>{row.date}</td>
                        <td><strong>{row.staff_name}</strong></td>
                        <td>
                          <span style={{ display: 'inline-block', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>
                            {badge.label}
                          </span>
                        </td>
                        <td>{row.check_in ? new Date(row.check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                        <td>{row.check_out ? new Date(row.check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                        <td style={{ fontWeight: 700 }}>{formatHours(row.check_in, row.check_out)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ─── ADD / EDIT STAFF MODAL ─── */}
      {staffModalOpen && (
        <div className="pos-pay-overlay">
          <div className="pos-pay-modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                {editingId ? 'Edit Staff Access' : 'Create Staff Login'}
              </h3>
              <button type="button" onClick={() => setStaffModalOpen(false)} style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveStaff} style={{ display: 'grid', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="form-label">Staff Name *</label>
                  <input className="form-input" placeholder="Full name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                </div>
                <div>
                  <label className="form-label">Login Email *</label>
                  <input className="form-input" type="email" placeholder="staff@chocodor.com" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required />
                </div>
                <div>
                  <label className="form-label">Phone (Optional)</label>
                  <input className="form-input" placeholder="Mobile number" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">{editingId ? 'New Password (Optional)' : 'Login Password *'}</label>
                  <input className="form-input" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required={!editingId} />
                </div>
              </div>

              <div>
                <label className="form-label">Role</label>
                <select className="form-input" value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{role.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '6px' }}>Allowed Sections</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {PERMISSIONS.map(([key, label]) => {
                    const active = form.permissions.includes(key)
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => togglePermission(key)}
                        className={`pos-action-pill ${active ? 'pos-action-pill--primary' : ''}`}
                        style={{ padding: '5px 10px', fontSize: '11.5px' }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="pos-btn pos-btn--outline" onClick={() => setStaffModalOpen(false)}>Cancel</button>
                <button type="submit" className="pos-btn pos-btn--orange">{editingId ? 'Update Staff' : 'Create Staff Login'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmStaff)}
        title={confirmStaff?.permanent ? 'Delete Staff Permanently' : 'Deactivate Staff'}
        message={
          confirmStaff
            ? confirmStaff.permanent
              ? `Permanently delete ${confirmStaff.staff.name}?`
              : `Deactivate ${confirmStaff.staff.name}? They cannot login after this.`
            : ''
        }
        confirmLabel={confirmStaff?.permanent ? 'Delete' : 'Deactivate'}
        loading={deactivatingStaff}
        onCancel={() => setConfirmStaff(null)}
        onConfirm={executeDeactivateStaff}
      />
    </div>
  )
}
