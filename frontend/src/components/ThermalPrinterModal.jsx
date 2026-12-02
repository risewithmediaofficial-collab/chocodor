import { useState } from 'react'
import { Bluetooth, CheckCircle2, Printer, Usb, Wifi, X } from 'lucide-react'
import {
  CAYSN_CN811_DEFAULTS,
  connectBlePrinter,
  connectThermalPrinter,
  connectUsbPrinter,
  getPlatformSupport,
  getPrinterConfig,
  savePrinterConfig,
  testTcpPrinter,
} from '../utils/thermalPrinter'

export default function ThermalPrinterModal({ open, onClose, onConnected }) {
  const [config, setConfig] = useState(() => getPrinterConfig())
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const platform = getPlatformSupport()

  if (!open) return null

  const updateAndSave = (partial, msg = '') => {
    const next = savePrinterConfig(partial)
    setConfig(next)
    setErrorMsg('')
    if (msg) setStatusMsg(msg)
    if (onConnected) onConnected(next)
  }

  const handleTestTcp = async () => {
    setErrorMsg('')
    setStatusMsg('')
    setBusy(true)
    try {
      savePrinterConfig({ mode: 'tcp', tcpHost: config.tcpHost, tcpPort: config.tcpPort })
      const res = await testTcpPrinter(config.tcpHost, config.tcpPort)
      setStatusMsg(`✓ ${res.message || 'Test slip printed!'}`)
      if (onConnected) onConnected(getPrinterConfig())
    } catch (err) {
      setErrorMsg(err.message || 'TCP print failed. Make sure backend & printer are on the same WiFi/LAN.')
    } finally {
      setBusy(false)
    }
  }

  const handlePairUsb = async () => {
    setErrorMsg('')
    setStatusMsg('')
    setBusy(true)
    try {
      await connectUsbPrinter()
      setConfig(getPrinterConfig())
      setStatusMsg('✓ USB Printer (CN811-UEWB) paired via WebUSB!')
      if (onConnected) onConnected(getPrinterConfig())
    } catch (err) {
      setErrorMsg(err.message || 'WebUSB pairing failed')
    } finally {
      setBusy(false)
    }
  }

  const handlePairSerial = async () => {
    setErrorMsg('')
    setStatusMsg('')
    setBusy(true)
    try {
      await connectThermalPrinter()
      setConfig(getPrinterConfig())
      setStatusMsg('✓ Serial/USB Printer paired!')
      if (onConnected) onConnected(getPrinterConfig())
    } catch (err) {
      setErrorMsg(err.message || 'Serial pairing failed')
    } finally {
      setBusy(false)
    }
  }

  const handlePairBle = async () => {
    setErrorMsg('')
    setStatusMsg('')
    setBusy(true)
    try {
      await connectBlePrinter()
      setConfig(getPrinterConfig())
      setStatusMsg(`✓ Bluetooth BLE paired (${CAYSN_CN811_DEFAULTS.btName})!`)
      if (onConnected) onConnected(getPrinterConfig())
    } catch (err) {
      setErrorMsg(err.message || 'Bluetooth BLE pairing failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pos-pay-overlay">
      <div
        className="pos-pay-modal"
        style={{ maxWidth: '520px', maxHeight: '88dvh', overflowY: 'auto', padding: '20px', display: 'grid', gap: '14px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 800, color: '#101828' }}>
              🖨️ Thermal Printer Setup ({CAYSN_CN811_DEFAULTS.model})
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#667085' }}>
              Detected: <strong>{platform.isIOS ? 'iPad / iOS' : platform.isAndroid ? 'Android' : 'Desktop'}</strong> • 80mm ESC/POS (576 dots)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #EAECF0', background: '#F9FAFB', color: '#344054', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            aria-label="Close printer setup"
          >
            <X size={16} />
          </button>
        </div>

        {/* 1. WiFi / LAN TCP (Best for iPad + Multi-Device) */}
        <div style={{ border: config.mode === 'tcp' ? '1.5px solid #FF6B00' : '1px solid #EAECF0', borderRadius: '14px', padding: '12px 14px', background: config.mode === 'tcp' ? '#FFF7ED' : '#FFFFFF', display: 'grid', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Wifi size={16} color="#FF6B00" />
              <strong style={{ fontSize: '13.5px', color: '#101828' }}>WiFi / LAN TCP (Port 9100)</strong>
            </div>
            <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#ECFDF3', color: '#15803D' }}>
              iPad / Android / PC
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 90px', gap: '8px' }}>
            <input
              type="text"
              className="form-input"
              value={config.tcpHost}
              onChange={(e) => setConfig((p) => ({ ...p, tcpHost: e.target.value }))}
              placeholder="192.168.1.100 or CN811-UEWB-49CC"
              style={{ fontSize: '12.5px', padding: '7px 10px' }}
            />
            <input
              type="number"
              className="form-input"
              value={config.tcpPort}
              onChange={(e) => setConfig((p) => ({ ...p, tcpPort: Number(e.target.value) || 9100 }))}
              placeholder="9100"
              style={{ fontSize: '12.5px', padding: '7px 10px' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              ['Ethernet IP', CAYSN_CN811_DEFAULTS.tcpHost],
              ['Hostname', CAYSN_CN811_DEFAULTS.hostname],
              ['Printer AP', CAYSN_CN811_DEFAULTS.apHost],
            ].map(([label, val]) => (
              <button
                key={label}
                type="button"
                className="pos-action-pill"
                style={{ padding: '4px 8px', fontSize: '11px' }}
                onClick={() => setConfig((p) => ({ ...p, tcpHost: val }))}
              >
                {label}: {val}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="pos-action-pill pos-action-pill--primary"
              disabled={busy}
              onClick={() => updateAndSave({ mode: 'tcp', tcpHost: config.tcpHost, tcpPort: config.tcpPort }, '✓ WiFi/LAN TCP mode active!')}
            >
              <CheckCircle2 size={13} /> Use WiFi / LAN TCP
            </button>
            <button
              type="button"
              className="pos-action-pill"
              disabled={busy}
              onClick={handleTestTcp}
            >
              <Printer size={13} /> {busy ? 'Testing...' : 'Test Print Slip'}
            </button>
          </div>
        </div>

        {/* 2. Bluetooth BLE & Android RawBT (Android & BLE) */}
        <div style={{ border: ['ble', 'rawbt'].includes(config.mode) ? '1.5px solid #FF6B00' : '1px solid #EAECF0', borderRadius: '14px', padding: '12px 14px', background: ['ble', 'rawbt'].includes(config.mode) ? '#FFF7ED' : '#FFFFFF', display: 'grid', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Bluetooth size={16} color="#2563EB" />
              <strong style={{ fontSize: '13.5px', color: '#101828' }}>Bluetooth ({CAYSN_CN811_DEFAULTS.btName})</strong>
            </div>
            <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#475467' }}>
              PIN: {CAYSN_CN811_DEFAULTS.btPin} • {CAYSN_CN811_DEFAULTS.btAddress}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="pos-action-pill"
              disabled={busy || !platform.hasWebBluetooth}
              onClick={handlePairBle}
            >
              <Bluetooth size={13} /> Pair Bluetooth BLE (Android / Bluefy)
            </button>
            <button
              type="button"
              className={`pos-action-pill ${config.mode === 'rawbt' ? 'pos-action-pill--primary' : ''}`}
              disabled={busy}
              onClick={() => updateAndSave({ mode: 'rawbt' }, '✓ Android RawBT mode enabled! Pair CN811-UEWB-49CC in RawBT app (PIN 0000).')}
            >
              📱 Android RawBT Print
            </button>
          </div>
        </div>

        {/* 3. USB Direct (Desktop Chrome/Edge & Android OTG) + iPad Browser Print */}
        <div style={{ border: ['usb', 'serial', 'browser'].includes(config.mode) ? '1.5px solid #FF6B00' : '1px solid #EAECF0', borderRadius: '14px', padding: '12px 14px', background: ['usb', 'serial', 'browser'].includes(config.mode) ? '#FFF7ED' : '#FFFFFF', display: 'grid', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Usb size={16} color="#0F172A" />
            <strong style={{ fontSize: '13.5px', color: '#101828' }}>USB Direct (VID:0x4B43 PID:0x3830) &amp; Browser 80mm</strong>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {platform.hasWebUSB && (
              <button type="button" className="pos-action-pill" disabled={busy} onClick={handlePairUsb}>
                <Usb size={13} /> Pair USB (WebUSB)
              </button>
            )}
            {platform.hasWebSerial && (
              <button type="button" className="pos-action-pill" disabled={busy} onClick={handlePairSerial}>
                🔌 Pair Serial (USB-COM)
              </button>
            )}
            <button
              type="button"
              className={`pos-action-pill ${config.mode === 'browser' ? 'pos-action-pill--primary' : ''}`}
              onClick={() => updateAndSave({ mode: 'browser' }, '✓ Browser 80mm / iPad AirPrint mode active!')}
            >
              🖨️ Browser 80mm / iPad AirPrint
            </button>
          </div>
        </div>

        {/* Printer Options */}
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '4px 2px', fontSize: '12.5px', fontWeight: 600, color: '#344054' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.beep}
              onChange={(e) => updateAndSave({ beep: e.target.checked })}
            />
            Beep on Print
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.openDrawer}
              onChange={(e) => updateAndSave({ openDrawer: e.target.checked })}
            />
            Open Cash Drawer on Print
          </label>
        </div>

        {statusMsg && (
          <div style={{ padding: '8px 12px', borderRadius: '10px', background: '#ECFDF3', border: '1px solid #BBF7D0', color: '#15803D', fontSize: '12px', fontWeight: 700 }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div style={{ padding: '8px 12px', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', fontSize: '12px', fontWeight: 700 }}>
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  )
}
