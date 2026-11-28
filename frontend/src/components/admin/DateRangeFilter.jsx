import { Calendar } from 'lucide-react'

export default function DateRangeFilter({ fromDate, toDate, onChange }) {
  const getTodayStr = () => new Date().toISOString().split('T')[0]

  const getPresetDates = (preset) => {
    const today = new Date()
    const todayStr = getTodayStr()

    if (preset === 'TODAY') return [todayStr, todayStr]
    if (preset === 'YESTERDAY') {
      const yest = new Date(today)
      yest.setDate(yest.getDate() - 1)
      const yestStr = yest.toISOString().split('T')[0]
      return [yestStr, yestStr]
    }
    if (preset === 'LAST_7_DAYS') {
      const d7 = new Date(today)
      d7.setDate(d7.getDate() - 6)
      return [d7.toISOString().split('T')[0], todayStr]
    }
    if (preset === 'THIS_MONTH') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
      return [firstDay.toISOString().split('T')[0], todayStr]
    }
    return ['', '']
  }

  const presets = [
    { key: 'TODAY', label: 'Today' },
    { key: 'YESTERDAY', label: 'Yesterday' },
    { key: 'LAST_7_DAYS', label: 'Last 7 Days' },
    { key: 'THIS_MONTH', label: 'This Month' },
    { key: 'ALL', label: 'All Time' },
  ]

  const isPresetActive = (key) => {
    const [pFrom, pTo] = getPresetDates(key)
    return fromDate === pFrom && toDate === pTo
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        background: '#FFFFFF',
        padding: '10px 14px',
        borderRadius: '14px',
        border: '1px solid #EAECF0',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#344054' }}>
          <Calendar size={14} color="#FF6B00" />
          <span>Period:</span>
        </div>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => onChange(e.target.value, toDate)}
          style={{
            padding: '6px 10px',
            borderRadius: '8px',
            border: '1px solid #E4E7EC',
            fontSize: '12px',
            fontFamily: 'inherit',
            background: '#F9FAFB',
            color: '#101828',
          }}
        />
        <span style={{ fontSize: '12px', color: '#667085' }}>to</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => onChange(fromDate, e.target.value)}
          style={{
            padding: '6px 10px',
            borderRadius: '8px',
            border: '1px solid #E4E7EC',
            fontSize: '12px',
            fontFamily: 'inherit',
            background: '#F9FAFB',
            color: '#101828',
          }}
        />
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {presets.map((p) => {
          const active = isPresetActive(p.key)
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => {
                const [f, t] = getPresetDates(p.key)
                onChange(f, t)
              }}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: active ? '1px solid #FF6B00' : '1px solid #EAECF0',
                background: active ? '#FF6B00' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#475467',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
