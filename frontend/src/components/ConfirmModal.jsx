import { X } from 'lucide-react'

export default function ConfirmModal({
  open,
  title = 'Confirm Delete',
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null

  return (
    <div className="pos-pay-overlay">
      <div
        className="pos-pay-modal"
        style={{
          maxWidth: '400px',
          padding: '20px',
          display: 'grid',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #EAECF0',
              background: '#F9FAFB',
              color: '#344054',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="Close confirmation"
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.5, color: '#475467' }}>{message}</p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
          <button
            type="button"
            className="pos-action-pill"
            onClick={onCancel}
            disabled={loading}
            style={{ padding: '8px 14px', fontSize: '12.5px' }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="pos-action-pill"
            onClick={onConfirm}
            disabled={loading}
            style={{
              padding: '8px 16px',
              fontSize: '12.5px',
              fontWeight: 800,
              background: '#DC2626',
              borderColor: '#DC2626',
              color: '#FFFFFF',
            }}
          >
            {loading ? 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
