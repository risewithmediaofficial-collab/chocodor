import { useState, useEffect } from 'react'
import { apiRequest } from '../../api/client'
import ThermalPrinterModal from '../../components/ThermalPrinterModal'
import {
  CAYSN_CN811_DEFAULTS,
  connectBlePrinter,
  connectThermalPrinter,
  connectUsbPrinter,
  getPlatformSupport,
  getPrinterConfig,
  isPrinterConnected,
  savePrinterConfig,
  testTcpPrinter,
} from '../../utils/thermalPrinter'

export default function AdminSettingsPage() {
  const [delivery, setDelivery] = useState({ standardCharge: 40, freeThreshold: 500, enabled: true })
  const [promotions, setPromotions] = useState({ firstOrderOfferEnabled: true, firstOrderDiscount: 20 })
  const [business, setBusiness] = useState({
    name: "Choco D'or",
    tagline: 'A Little Luxury In Every Bite',
    phone: '+91 98765 43210',
    address: 'Choco D\'or Confectionery Boutique, Krishnagiri, Tamil Nadu',
    gst: '33AAAAA0000A1Z5',
    fssai: '12426000000001',
  })

  const [loading, setLoading] = useState(true)
  const [savedMsg, setSavedMsg] = useState('')
  const [printerConfig, setPrinterConfig] = useState(() => getPrinterConfig())
  const [printerModalOpen, setPrinterModalOpen] = useState(false)
  const [printerBusy, setPrinterBusy] = useState(false)
  const [printerStatus, setPrinterStatus] = useState('')
  const platform = getPlatformSupport()

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true)
        const data = await apiRequest('/settings', { isAdmin: true })
        if (data.settings) {
          if (data.settings.delivery) setDelivery(data.settings.delivery)
          if (data.settings.promotions) setPromotions(data.settings.promotions)
          if (data.settings.business) setBusiness(data.settings.business)
        }
      } catch (err) {
        console.error('Failed to load settings:', err)
      } finally {
        setLoading(false)
      }
    }
    loadSettings()
  }, [])

  const handleSaveDelivery = async (e) => {
    e.preventDefault()
    setSavedMsg('')
    try {
      await apiRequest('/settings/delivery', {
        method: 'PATCH',
        isAdmin: true,
        body: delivery,
      })
      setSavedMsg('✓ Delivery settings saved successfully!')
    } catch (err) {
      alert(`Save error: ${err.message}`)
    }
  }

  const handleSavePromotions = async (e) => {
    e.preventDefault()
    setSavedMsg('')
    try {
      await apiRequest('/settings/promotions', {
        method: 'PATCH',
        isAdmin: true,
        body: promotions,
      })
      setSavedMsg('✓ Promotion settings saved successfully!')
    } catch (err) {
      alert(`Save error: ${err.message}`)
    }
  }

  const handleSaveBusiness = async (e) => {
    e.preventDefault()
    setSavedMsg('')
    try {
      await apiRequest('/settings/business', {
        method: 'PATCH',
        isAdmin: true,
        body: business,
      })
      setSavedMsg('✓ Business details saved successfully!')
    } catch (err) {
      alert(`Save error: ${err.message}`)
    }
  }

  if (loading) return <div style={{ padding: '40px' }}>Loading store settings...</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '860px' }}>
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Store Settings &amp; Business Rules</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Delivery Rules, Promotions &amp; Invoice Details</div>
        </div>
      </div>

      {savedMsg && (
        <div style={{ background: '#ECFDF3', border: '1px solid #BBF7D0', color: '#15803D', padding: '12px 16px', borderRadius: '12px', fontWeight: 700, fontSize: '13px' }}>
          {savedMsg}
        </div>
      )}

      {/* 1. Delivery Charge Rules */}
      <div className="admin-card">
        <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#101828', margin: '0 0 14px' }}>
          🛵 Delivery Pricing Rules
        </h3>

        <form onSubmit={handleSaveDelivery} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div>
              <label className="form-label">Standard Delivery Charge (₹)</label>
              <input
                type="number"
                required
                value={delivery.standardCharge}
                onChange={(e) => setDelivery({ ...delivery, standardCharge: parseFloat(e.target.value) || 0 })}
                className="form-input"
              />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Applied when subtotal is below free threshold.</span>
            </div>

            <div>
              <label className="form-label">Free Delivery Threshold (₹)</label>
              <input
                type="number"
                required
                value={delivery.freeThreshold}
                onChange={(e) => setDelivery({ ...delivery, freeThreshold: parseFloat(e.target.value) || 0 })}
                className="form-input"
              />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Orders at or above this value get FREE delivery (₹0).</span>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={delivery.enabled}
              onChange={(e) => setDelivery({ ...delivery, enabled: e.target.checked })}
            />
            Enable Free Delivery Promotion
          </label>

          <button type="submit" className="btn btn--gold btn--sm" style={{ alignSelf: 'flex-start', padding: '10px 20px' }}>
            Save Delivery Rules →
          </button>
        </form>
      </div>

      {/* 2. First Order Promotion */}
      <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '20px', border: '1px solid rgba(61,37,30,0.1)', marginBottom: '28px' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--cocoa-dark)', margin: '0 0 16px' }}>
          🎉 First-Time Customer Offer
        </h3>

        <form onSubmit={handleSavePromotions} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label className="form-label">First Order Discount (₹)</label>
              <input
                type="number"
                required
                value={promotions.firstOrderDiscount}
                onChange={(e) => setPromotions({ ...promotions, firstOrderDiscount: parseFloat(e.target.value) || 0 })}
                className="form-input"
              />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Deducted server-side on first order (e.g. ₹20).</span>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={promotions.firstOrderOfferEnabled}
              onChange={(e) => setPromotions({ ...promotions, firstOrderOfferEnabled: e.target.checked })}
            />
            Enable ₹20 First-Order Welcome Offer for New Signups
          </label>

          <button type="submit" className="btn btn--gold btn--sm" style={{ alignSelf: 'flex-start', padding: '10px 20px' }}>
            Save Promotion Rules →
          </button>
        </form>
      </div>

      {/* 3. Official Business Details */}
      <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '20px', border: '1px solid rgba(61,37,30,0.1)' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--cocoa-dark)', margin: '0 0 16px' }}>
          🏪 Official Business &amp; Tax Details (For Invoices)
        </h3>

        <form onSubmit={handleSaveBusiness} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label className="form-label">Business Name</label>
              <input
                type="text"
                value={business.name}
                onChange={(e) => setBusiness({ ...business, name: e.target.value })}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                value={business.phone}
                onChange={(e) => setBusiness({ ...business, phone: e.target.value })}
                className="form-input"
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Store Address</label>
              <input
                type="text"
                value={business.address}
                onChange={(e) => setBusiness({ ...business, address: e.target.value })}
                className="form-input"
              />
            </div>
            <div style={{ gridColumn: '1 / -1', background: '#FAF6F0', padding: '14px 18px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(179,123,36,0.2)' }}>
              <div>
                <strong style={{ fontSize: '13px', color: 'var(--cocoa-dark)', display: 'block' }}>
                  Enable GST on Invoices &amp; Bills
                </strong>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Currently turned OFF by default. Turn ON anytime if you wish to show CGST (2.5%), SGST (2.5%), and GSTIN on customer bills.
                </span>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 800, fontSize: '13px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(business.enableGst)}
                  onChange={(e) => setBusiness({ ...business, enableGst: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <span style={{ color: business.enableGst ? '#2E6F40' : 'var(--text-muted)' }}>
                  {business.enableGst ? '🟢 GST Active' : '⚪ GST Disabled'}
                </span>
              </label>
            </div>

            <div>
              <label className="form-label">GSTIN (Optional)</label>
              <input
                type="text"
                value={business.gst || ''}
                onChange={(e) => setBusiness({ ...business, gst: e.target.value })}
                className="form-input"
                placeholder="33ADEPA2229C2ZG"
              />
            </div>
            <div>
              <label className="form-label">FSSAI License Number</label>
              <input
                type="text"
                value={business.fssai || ''}
                onChange={(e) => setBusiness({ ...business, fssai: e.target.value })}
                className="form-input"
                placeholder="22418107000384"
              />
            </div>
          </div>

          <button type="submit" className="btn btn--gold btn--sm" style={{ alignSelf: 'flex-start', padding: '10px 20px' }}>
            Save Business Details →
          </button>
        </form>
      </div>

      {/* 4. Thermal Printer & Receipt Settings (POSITEASY Style) */}
      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#101828', margin: 0 }}>
              🖨️ Thermal Printer &amp; Receipt Settings ({CAYSN_CN811_DEFAULTS.model})
            </h3>
            <span style={{ fontSize: '11.5px', color: '#667085' }}>
              Pair USB, Bluetooth BLE, Android RawBT, WiFi/LAN TCP (Port 9100), or iPad AirPrint
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: '999px',
                background: isPrinterConnected() ? '#ECFDF3' : '#FFF7ED',
                color: isPrinterConnected() ? '#15803D' : '#C2410C',
                border: isPrinterConnected() ? '1px solid #BBF7D0' : '1px solid #FED7AA',
              }}
            >
              {isPrinterConnected() ? `● Active (${printerConfig.mode.toUpperCase()})` : '○ Browser / AirPrint'}
            </span>
            <button
              type="button"
              className="pos-action-pill pos-action-pill--primary"
              onClick={() => setPrinterModalOpen(true)}
            >
              🔌 Pair / Setup Printer
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            const next = savePrinterConfig(printerConfig)
            setPrinterConfig(next)
            setSavedMsg('✓ Thermal printer & receipt settings saved!')
            setPrinterStatus('✓ Printer preferences saved.')
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
            <div>
              <label className="form-label">Connection Mode</label>
              <select
                className="form-input"
                value={printerConfig.mode}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, mode: e.target.value }))}
              >
                <option value="browser">Browser 80mm / iPad AirPrint</option>
                <option value="tcp">WiFi / LAN TCP (Port 9100)</option>
                <option value="usb">USB Direct (WebUSB • Desktop / Android)</option>
                <option value="serial">USB-Serial (WebSerial • Desktop)</option>
                <option value="ble">Bluetooth BLE ({CAYSN_CN811_DEFAULTS.btName})</option>
                <option value="rawbt">Android RawBT App (BT PIN 0000)</option>
              </select>
            </div>

            <div>
              <label className="form-label">Paper Width</label>
              <select
                className="form-input"
                value={printerConfig.paperWidth}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, paperWidth: e.target.value }))}
              >
                <option value="80mm">80mm (48 chars / 576 dots)</option>
                <option value="58mm">58mm (32 chars / 384 dots)</option>
              </select>
            </div>

            <div>
              <label className="form-label">Bill Copies</label>
              <select
                className="form-input"
                value={printerConfig.copies}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, copies: Number(e.target.value) || 1 }))}
              >
                <option value={1}>1 Copy</option>
                <option value={2}>2 Copies</option>
                <option value={3}>3 Copies</option>
              </select>
            </div>
          </div>

          {printerConfig.mode === 'tcp' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px auto', gap: '10px', alignItems: 'end' }}>
              <div>
                <label className="form-label">Printer IP / Hostname</label>
                <input
                  type="text"
                  className="form-input"
                  value={printerConfig.tcpHost}
                  onChange={(e) => setPrinterConfig((p) => ({ ...p, tcpHost: e.target.value }))}
                  placeholder="192.168.1.100 or CN811-UEWB-49CC"
                />
              </div>
              <div>
                <label className="form-label">TCP Port</label>
                <input
                  type="number"
                  className="form-input"
                  value={printerConfig.tcpPort}
                  onChange={(e) => setPrinterConfig((p) => ({ ...p, tcpPort: Number(e.target.value) || 9100 }))}
                />
              </div>
              <button
                type="button"
                className="pos-action-pill"
                disabled={printerBusy}
                style={{ height: '40px' }}
                onClick={async () => {
                  setPrinterBusy(true)
                  setPrinterStatus('')
                  try {
                    savePrinterConfig(printerConfig)
                    const res = await testTcpPrinter(printerConfig.tcpHost, printerConfig.tcpPort)
                    setPrinterStatus(`✓ ${res.message || 'Test slip printed!'}`)
                  } catch (err) {
                    setPrinterStatus(`✕ ${err.message}`)
                  } finally {
                    setPrinterBusy(false)
                  }
                }}
              >
                {printerBusy ? 'Testing...' : 'Test TCP Print'}
              </button>
            </div>
          )}

          {/* Quick Device Pairing Buttons */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {platform.hasWebUSB && (
              <button
                type="button"
                className="pos-action-pill"
                disabled={printerBusy}
                onClick={async () => {
                  setPrinterBusy(true)
                  try {
                    await connectUsbPrinter()
                    setPrinterConfig(getPrinterConfig())
                    setPrinterStatus('✓ Paired via WebUSB (CN811-UEWB)!')
                  } catch (err) {
                    setPrinterStatus(`✕ ${err.message}`)
                  } finally {
                    setPrinterBusy(false)
                  }
                }}
              >
                🔌 Pair USB (CN811)
              </button>
            )}
            {platform.hasWebSerial && (
              <button
                type="button"
                className="pos-action-pill"
                disabled={printerBusy}
                onClick={async () => {
                  setPrinterBusy(true)
                  try {
                    await connectThermalPrinter()
                    setPrinterConfig(getPrinterConfig())
                    setPrinterStatus('✓ Paired via USB-Serial!')
                  } catch (err) {
                    setPrinterStatus(`✕ ${err.message}`)
                  } finally {
                    setPrinterBusy(false)
                  }
                }}
              >
                🔌 Pair Serial
              </button>
            )}
            <button
              type="button"
              className="pos-action-pill"
              disabled={printerBusy}
              onClick={async () => {
                setPrinterBusy(true)
                try {
                  await connectBlePrinter()
                  setPrinterConfig(getPrinterConfig())
                  setPrinterStatus(`✓ Paired Bluetooth BLE (${CAYSN_CN811_DEFAULTS.btName})!`)
                } catch (err) {
                  setPrinterStatus(`✕ ${err.message}`)
                } finally {
                  setPrinterBusy(false)
                }
              }}
            >
              📶 Pair Bluetooth BLE
            </button>
          </div>

          {/* Toggles */}
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12.5px', fontWeight: 700, color: '#344054' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(printerConfig.printKotFirst)}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, printKotFirst: e.target.checked }))}
              />
              Print KOT 1st (Table &amp; Items)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(printerConfig.printMerchantCopy)}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, printMerchantCopy: e.target.checked }))}
              />
              Print 2 Bills (Customer + Merchant Copy)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(printerConfig.autoPrintOnComplete)}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, autoPrintOnComplete: e.target.checked }))}
              />
              Auto-Print on Completed &amp; Print
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(printerConfig.beep)}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, beep: e.target.checked }))}
              />
              Beep on Print
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(printerConfig.openDrawer)}
                onChange={(e) => setPrinterConfig((p) => ({ ...p, openDrawer: e.target.checked }))}
              />
              Open Cash Drawer on Print
            </label>
          </div>

          <div>
            <label className="form-label">Receipt Footer Message</label>
            <input
              type="text"
              className="form-input"
              value={printerConfig.footerNote}
              onChange={(e) => setPrinterConfig((p) => ({ ...p, footerNote: e.target.value }))}
              placeholder="Thank You! Visit Again - Choco D'or"
            />
          </div>

          {printerStatus && (
            <div style={{ fontSize: '12px', fontWeight: 700, color: printerStatus.startsWith('✓') ? '#15803D' : '#DC2626' }}>
              {printerStatus}
            </div>
          )}

          <button type="submit" className="btn btn--gold btn--sm" style={{ alignSelf: 'flex-start', padding: '10px 20px' }}>
            Save Printer Settings →
          </button>
        </form>
      </div>

      <ThermalPrinterModal
        open={printerModalOpen}
        onClose={() => setPrinterModalOpen(false)}
        onConnected={(next) => {
          setPrinterConfig(next)
          setPrinterStatus(`✓ Active printer mode: ${next.mode.toUpperCase()}`)
        }}
      />
    </div>
  )
}
