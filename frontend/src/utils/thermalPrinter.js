import { apiRequest } from '../api/client'

/**
 * Multi-Platform ESC/POS Thermal Printer Utility
 * Pre-configured for Caysn CN811-UEWB (80mm / 576 dots / ESC-POS):
 *  - USB VID: 0x4B43, PID: 0x3830 (Desktop Chrome/Edge & Android OTG via WebUSB / WebSerial)
 *  - TCP / WiFi / Ethernet: Port 9100, Hostname CN811-UEWB-49CC, Ethernet IP 192.168.1.100, AP IP 192.168.223.1 (iPad, Android, Desktop)
 *  - Bluetooth BLE / SPP: CN811-UEWB-49CC (08:13:78:DA:49:CC, PIN 0000) via Web Bluetooth (Android Chrome / iOS Bluefy) or RawBT (Android)
 */

const CONFIG_STORAGE_KEY = 'chocodor_printer_config'

export const CAYSN_CN811_DEFAULTS = {
  model: 'CN811-UEWB',
  usbVendorId: 0x4b43,
  usbProductId: 0x3830,
  tcpHost: '192.168.1.100',
  tcpPort: 9100,
  apHost: '192.168.223.1',
  hostname: 'CN811-UEWB-49CC',
  btName: 'CN811-UEWB-49CC',
  btAddress: '08:13:78:DA:49:CC',
  btPin: '0000',
}

let activeSerialPort = null
let activeUsbDevice = null
let activeUsbEndpointOut = null
let activeBleChar = null

export function getPrinterConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return {
      mode: parsed.mode || 'browser', // 'browser' | 'tcp' | 'usb' | 'serial' | 'ble' | 'rawbt'
      tcpHost: parsed.tcpHost || CAYSN_CN811_DEFAULTS.tcpHost,
      tcpPort: Number(parsed.tcpPort || CAYSN_CN811_DEFAULTS.tcpPort),
      paperWidth: parsed.paperWidth === '58mm' ? '58mm' : '80mm',
      copies: Math.min(Math.max(1, Number(parsed.copies || 1)), 3),
      autoPrintOnComplete: parsed.autoPrintOnComplete !== undefined ? Boolean(parsed.autoPrintOnComplete) : true,
      beep: parsed.beep !== undefined ? Boolean(parsed.beep) : true,
      openDrawer: Boolean(parsed.openDrawer),
      footerNote: parsed.footerNote || "Thank You! Visit Again - Choco D'or",
    }
  } catch {
    return {
      mode: 'browser',
      tcpHost: CAYSN_CN811_DEFAULTS.tcpHost,
      tcpPort: CAYSN_CN811_DEFAULTS.tcpPort,
      paperWidth: '80mm',
      copies: 1,
      autoPrintOnComplete: true,
      beep: true,
      openDrawer: false,
      footerNote: "Thank You! Visit Again - Choco D'or",
    }
  }
}

export function savePrinterConfig(partial) {
  const next = { ...getPrinterConfig(), ...partial }
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent('chocodor:printer-config-changed', { detail: next }))
  } catch {
    // ignore storage errors
  }
  return next
}

export function getPlatformSupport() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isAndroid = /Android/i.test(ua)
  const hasWebSerial = typeof navigator !== 'undefined' && 'serial' in navigator
  const hasWebUSB = typeof navigator !== 'undefined' && 'usb' in navigator
  const hasWebBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator
  return { isIOS, isAndroid, hasWebSerial, hasWebUSB, hasWebBluetooth }
}

export function isDirectPrintSupported() {
  const { hasWebSerial, hasWebUSB, hasWebBluetooth, isIOS, isAndroid } = getPlatformSupport()
  return hasWebSerial || hasWebUSB || hasWebBluetooth || isIOS || isAndroid
}

export function isPrinterConnected() {
  const cfg = getPrinterConfig()
  if (cfg.mode === 'tcp' && cfg.tcpHost) return true
  if (cfg.mode === 'rawbt') return true
  if (activeUsbDevice && activeUsbDevice.opened && activeUsbEndpointOut) return true
  if (activeSerialPort && (activeSerialPort.writable || activeSerialPort.readable)) return true
  if (activeBleChar) return true
  return false
}

export async function connectThermalPrinter(baudRate = 9600) {
  if (typeof navigator === 'undefined' || !('serial' in navigator)) {
    throw new Error('WebSerial requires Chrome or Edge on Desktop.')
  }
  const port = await navigator.serial.requestPort()
  if (!port.readable && !port.writable) {
    await port.open({ baudRate })
  }
  activeSerialPort = port
  savePrinterConfig({ mode: 'serial' })
  return port
}

export async function connectUsbPrinter() {
  if (typeof navigator === 'undefined' || !('usb' in navigator)) {
    throw new Error('WebUSB requires Chrome or Edge on Desktop or Android.')
  }
  const device = await navigator.usb.requestDevice({
    filters: [
      { vendorId: CAYSN_CN811_DEFAULTS.usbVendorId, productId: CAYSN_CN811_DEFAULTS.usbProductId },
      { vendorId: CAYSN_CN811_DEFAULTS.usbVendorId },
      { classCode: 7 }, // USB Printer Class
    ],
  })
  await device.open()
  if (device.configuration === null) {
    await device.selectConfiguration(1)
  }
  const iface = device.configuration.interfaces[0]
  await device.claimInterface(iface.interfaceNumber)
  const outEndpoint = iface.alternate.endpoints.find((ep) => ep.direction === 'out')
  if (!outEndpoint) throw new Error('No USB OUT endpoint found on printer.')
  activeUsbDevice = device
  activeUsbEndpointOut = outEndpoint.endpointNumber
  savePrinterConfig({ mode: 'usb' })
  return device
}

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
]

export async function connectBlePrinter() {
  if (typeof navigator === 'undefined' || !('bluetooth' in navigator)) {
    throw new Error('Bluetooth BLE requires Chrome on Android (or Bluefy browser on iPad/iPhone).')
  }
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_PRINTER_SERVICES,
  })
  const server = await device.gatt.connect()
  for (const svcUuid of BLE_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(svcUuid)
      const chars = await service.getCharacteristics()
      const writable = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse)
      if (writable) {
        activeBleChar = writable
        savePrinterConfig({ mode: 'ble' })
        return device
      }
    } catch {
      // try next BLE service UUID
    }
  }
  throw new Error('Connected to Bluetooth device, but no writable ESC/POS BLE characteristic was found. On Android, you can use RawBT mode with BT Classic (PIN 0000).')
}

function uint8ToBase64(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function padRight(str, len) {
  const s = String(str || '').slice(0, len)
  return s + ' '.repeat(Math.max(0, len - s.length))
}

function padLeft(str, len) {
  const s = String(str || '').slice(0, len)
  return ' '.repeat(Math.max(0, len - s.length)) + s
}

function formatLine48(left, right) {
  const l = String(left || '')
  const r = String(right || '')
  const spaces = Math.max(1, 48 - l.length - r.length)
  return `${l}${' '.repeat(spaces)}${r}`
}

export function buildEscPosReceipt(invoiceData, options = {}) {
  const cfg = { ...getPrinterConfig(), ...options }
  const { invoice = {}, business = {} } = invoiceData || {}
  const ESC = 0x1b
  const GS = 0x1d
  const bytes = []

  const pushText = (text) => {
    const encoder = new TextEncoder()
    bytes.push(...encoder.encode(`${text}\n`))
  }

  const storePhone =
    !business.phone || business.phone === '+91 94880 54036'
      ? '+91 7200121907'
      : business.phone

  // Initialize printer
  bytes.push(ESC, 0x40)
  // Center align + Bold
  bytes.push(ESC, 0x61, 0x01, ESC, 0x45, 0x01)
  pushText((business.name || "CHOCO D'OR").toUpperCase())
  bytes.push(ESC, 0x45, 0x00)
  if (business.address) pushText(business.address)
  pushText(`Ph: ${storePhone}`)
  if (business.fssai) pushText(`FSSAI: ${business.fssai}`)
  pushText('*** TAX INVOICE ***')

  // Left align
  bytes.push(ESC, 0x61, 0x00)
  pushText('-'.repeat(48))
  pushText(formatLine48(invoice.customer_name || 'Walk-in Guest', invoice.customer_mobile || ''))
  pushText(formatLine48(`Inv: ${invoice.invoice_number || ''}`, `${(invoice.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0)} Qty`))
  pushText(formatLine48(new Date(invoice.created_at || Date.now()).toLocaleString(), invoice.order_type || 'POS'))
  pushText('-'.repeat(48))
  pushText(`${padRight('ITEM', 24)}${padLeft('QTY', 5)}${padLeft('RATE', 9)}${padLeft('AMT', 10)}`)
  pushText('-'.repeat(48))

  for (const item of invoice.items || []) {
    const name = String(item.product_name_snapshot || 'Item')
    const qty = String(item.quantity || 1)
    const rate = Number(item.unit_price_snapshot || 0).toFixed(0)
    const amt = Number(item.subtotal || 0).toFixed(2)
    pushText(`${padRight(name, 24)}${padLeft(qty, 5)}${padLeft(rate, 9)}${padLeft(amt, 10)}`)
    if (name.length > 24) {
      pushText(`  ${name.slice(24, 46)}`)
    }
  }

  pushText('-'.repeat(48))
  pushText(formatLine48('Sub Total', `Rs.${Number(invoice.subtotal || 0).toFixed(2)}`))
  if (Number(invoice.extra_discount || 0) > 0) {
    pushText(formatLine48('Discount', `-Rs.${Number(invoice.extra_discount).toFixed(2)}`))
  }
  bytes.push(ESC, 0x45, 0x01)
  pushText(formatLine48('TOTAL', `Rs.${Number(invoice.total_amount || 0).toFixed(2)}`))
  bytes.push(ESC, 0x45, 0x00)
  pushText(formatLine48(`Paid (${invoice.payment_method || 'CASH'})`, `Rs.${Number(invoice.total_amount || 0).toFixed(2)}`))
  pushText('-'.repeat(48))

  // Center footer
  bytes.push(ESC, 0x61, 0x01)
  if (Number(invoice.total_royalty_points || 0) > 0) {
    pushText(`+${invoice.total_royalty_points} Loyalty Points Earned!`)
  }
  pushText(cfg.footerNote || "Thank You! Visit Again - Choco D'or")
  pushText(`Helpline: ${storePhone}`)
  pushText('\n\n\n')

  if (cfg.beep) {
    bytes.push(ESC, 0x42, 0x02, 0x01)
  }
  if (cfg.openDrawer) {
    bytes.push(ESC, 0x70, 0x00, 0x19, 0xfa)
  }

  // Partial cut
  bytes.push(GS, 0x56, 0x42, 0x00)
  return new Uint8Array(bytes)
}

export async function printRawBytes(payload) {
  const cfg = getPrinterConfig()

  // 1. WebUSB (Caysn CN811-UEWB VID:0x4B43 PID:0x3830)
  if (cfg.mode === 'usb' || (activeUsbDevice && activeUsbDevice.opened && activeUsbEndpointOut)) {
    if (!activeUsbDevice || !activeUsbDevice.opened) {
      await connectUsbPrinter()
    }
    await activeUsbDevice.transferOut(activeUsbEndpointOut, payload)
    return
  }

  // 2. WebSerial
  if (cfg.mode === 'serial' || (activeSerialPort && activeSerialPort.writable)) {
    if (!activeSerialPort || !activeSerialPort.writable) {
      await connectThermalPrinter()
    }
    const writer = activeSerialPort.writable.getWriter()
    try {
      await writer.write(payload)
    } finally {
      writer.releaseLock()
    }
    return
  }

  // 3. Bluetooth BLE (Android Chrome / Bluefy iOS)
  if (cfg.mode === 'ble' || activeBleChar) {
    if (!activeBleChar) {
      await connectBlePrinter()
    }
    const chunkSize = 180
    for (let i = 0; i < payload.length; i += chunkSize) {
      const chunk = payload.slice(i, i + chunkSize)
      if (activeBleChar.properties.writeWithoutResponse) {
        await activeBleChar.writeValueWithoutResponse(chunk)
      } else {
        await activeBleChar.writeValue(chunk)
      }
    }
    return
  }

  // 4. WiFi / Ethernet TCP Port 9100 via Backend (iPad, Android, Desktop)
  if (cfg.mode === 'tcp') {
    await apiRequest('/pos/print-tcp', {
      method: 'POST',
      isAdmin: true,
      body: {
        host: cfg.tcpHost,
        port: cfg.tcpPort,
        base64Payload: uint8ToBase64(payload),
      },
    })
    return
  }

  // 5. Android RawBT App Deep Link (Bluetooth Classic 08:13:78:DA:49:CC / USB OTG)
  if (cfg.mode === 'rawbt') {
    const b64 = uint8ToBase64(payload)
    window.location.href = `rawbt:base64,${b64}`
    return
  }

  throw new Error('No direct thermal printer transport is active.')
}

export async function printInvoiceDirect(invoiceData) {
  const cfg = getPrinterConfig()
  const payload = buildEscPosReceipt(invoiceData)
  const copies = Math.min(Math.max(1, Number(cfg.copies || 1)), 3)
  for (let c = 0; c < copies; c++) {
    await printRawBytes(payload)
  }
}

export async function testTcpPrinter(host, port = 9100) {
  return apiRequest('/pos/test-tcp', {
    method: 'POST',
    isAdmin: true,
    body: { host, port: Number(port) || 9100, printTest: true },
  })
}
