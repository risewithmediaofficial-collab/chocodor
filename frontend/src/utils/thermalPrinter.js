import { apiRequest } from '../api/client'
import logoImg from '../assets/logo.jpg'
import { formatISTDateTime } from './dateTime'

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
      printKotFirst: parsed.printKotFirst !== undefined ? Boolean(parsed.printKotFirst) : true,
      printMerchantCopy: parsed.printMerchantCopy !== undefined ? Boolean(parsed.printMerchantCopy) : true,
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
      printKotFirst: true,
      printMerchantCopy: true,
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
  '0000ff00-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
]

export async function connectBlePrinter() {
  if (typeof navigator === 'undefined' || !navigator.bluetooth) {
    throw new Error('Bluetooth BLE is not available in this browser. On iPad/iPhone, open this page in the Bluefy browser app and allow Bluetooth permission.')
  }
  let device
  try {
    device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_PRINTER_SERVICES,
    })
  } catch (err) {
    // Some iOS BLE shims (Bluefy) prefer acceptAllDevices without optionalServices or fail with specific error
    if (err?.name === 'NotFoundError') throw err
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true })
  }
  const server = await device.gatt.connect()

  // 1. Try known ESC/POS BLE service UUIDs
  for (const svcUuid of BLE_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(svcUuid)
      const chars = await service.getCharacteristics()
      const writable = chars.find((c) => c.properties?.writeWithoutResponse || c.properties?.write)
      if (writable) {
        activeBleChar = writable
        savePrinterConfig({ mode: 'ble' })
        return device
      }
    } catch {
      // try next BLE service UUID
    }
  }

  // 2. Fallback: scan all primary services exposed by the printer
  try {
    const services = await server.getPrimaryServices()
    for (const service of services) {
      const chars = await service.getCharacteristics()
      const writable = chars.find((c) => c.properties?.writeWithoutResponse || c.properties?.write)
      if (writable) {
        activeBleChar = writable
        savePrinterConfig({ mode: 'ble' })
        return device
      }
    }
  } catch {
    // ignore scan fallback failure
  }

  throw new Error('Connected to Bluetooth device, but no writable ESC/POS BLE characteristic was found. On Android, use RawBT mode with BT Classic (PIN 0000).')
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

function formatLine(left, right, width = 48) {
  const l = String(left || '')
  const r = String(right || '')
  const spaces = Math.max(1, width - l.length - r.length)
  return `${l}${' '.repeat(spaces)}${r}`
}

function wrapWords(text, maxWidth = 44) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word.length > maxWidth ? word.slice(0, maxWidth) : word
    } else if (current.length + 1 + word.length <= maxWidth) {
      current += ` ${word}`
    } else {
      lines.push(current)
      current = word.length > maxWidth ? word.slice(0, maxWidth) : word
    }
  }
  if (current) lines.push(current)
  return lines
}

let cachedLogoRaster = null

async function getLogoEscPosRaster(maxWidthPx = 168) {
  if (cachedLogoRaster) return cachedLogoRaster
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.crossOrigin = 'anonymous'
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = logoImg
    })
    const targetW = Math.ceil(maxWidthPx / 8) * 8
    const scale = targetW / (img.naturalWidth || targetW)
    const targetH = Math.max(24, Math.round((img.naturalHeight || targetW) * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const { data } = ctx.getImageData(0, 0, targetW, targetH)
    const bytesPerRow = targetW / 8
    const header = [
      0x1d, 0x76, 0x30, 0x00,
      bytesPerRow & 0xff, (bytesPerRow >> 8) & 0xff,
      targetH & 0xff, (targetH >> 8) & 0xff,
    ]
    const raster = new Uint8Array(header.length + bytesPerRow * targetH)
    raster.set(header, 0)

    for (let y = 0; y < targetH; y++) {
      for (let xByte = 0; xByte < bytesPerRow; xByte++) {
        let b = 0
        for (let bit = 0; bit < 8; bit++) {
          const x = xByte * 8 + bit
          const idx = (y * targetW + x) * 4
          const r = data[idx]
          const g = data[idx + 1]
          const bl = data[idx + 2]
          const a = data[idx + 3]
          const lum = a < 128 ? 255 : (0.299 * r + 0.587 * g + 0.114 * bl)
          if (lum < 155) {
            b |= 1 << (7 - bit)
          }
        }
        raster[header.length + y * bytesPerRow + xByte] = b
      }
    }
    cachedLogoRaster = raster
    return raster
  } catch {
    return null
  }
}

export function buildEscPosKot(invoiceData, options = {}) {
  const cfg = { ...getPrinterConfig(), ...options }
  const { invoice = {} } = invoiceData || {}
  const ESC = 0x1b
  const GS = 0x1d
  const bytes = []
  const lineWidth = cfg.paperWidth === '58mm' ? 32 : 44
  const kotItems = Array.isArray(options.kotItemsOverride) && options.kotItemsOverride.length > 0
    ? options.kotItemsOverride
    : invoice.items || []
  const isIncremental = Array.isArray(options.kotItemsOverride) && options.kotItemsOverride.length > 0

  const pushText = (text) => {
    const encoder = new TextEncoder()
    bytes.push(...encoder.encode(`${text}\n`))
  }

  const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableLabel = invoice.table_or_token_no ? `${invoice.table_or_token_no}` : orderTypeLabel
  const totalQty = kotItems.reduce((s, i) => s + Number(i.quantity || 1), 0)

  // Initialize printer & center all lines horizontally on paper
  bytes.push(ESC, 0x40, ESC, 0x61, 0x01)

  // Centered KOT Title
  bytes.push(ESC, 0x61, 0x01, ESC, 0x45, 0x01, GS, 0x21, 0x11)
  pushText(isIncremental ? 'ADD-ON KOT (NEW)' : 'KITCHEN ORDER (KOT)')
  bytes.push(GS, 0x21, 0x00)
  pushText(`${tableLabel} | ${orderTypeLabel}`)
  bytes.push(ESC, 0x45, 0x00)

  // Center KOT metadata & items block
  bytes.push(ESC, 0x61, 0x01)
  pushText('='.repeat(lineWidth))
  const kotId = invoice.kot_number || invoice.order_number || invoice.invoice_number || ''
  pushText(formatLine(`KOT: ${kotId}`, `Inv: ${invoice.invoice_number || ''}`, lineWidth))
  pushText(formatLine(formatISTDateTime(invoice.created_at || Date.now()), `${totalQty} Qty`, lineWidth))
  if (invoice.customer_name && invoice.customer_name !== 'Walk-in Guest') {
    pushText(`Customer: ${invoice.customer_name}`)
  }
  pushText('-'.repeat(lineWidth))

  bytes.push(ESC, 0x45, 0x01)
  pushText(`${padRight('QTY', 6)}${padRight('ITEM', lineWidth - 6)}`)
  bytes.push(ESC, 0x45, 0x00)
  pushText('-'.repeat(lineWidth))

  for (const item of kotItems) {
    const qtyStr = `${Number(item.quantity || 1)}x`
    const itemName = String(item.product_name_snapshot || item.name || 'Item').trim().slice(0, lineWidth - 5)
    bytes.push(ESC, 0x45, 0x01)
    pushText(padRight(`${padRight(qtyStr, 5)}${itemName}`, lineWidth))
    bytes.push(ESC, 0x45, 0x00)

    if (Array.isArray(item.addons_snapshot) && item.addons_snapshot.length > 0) {
      const addonNames = item.addons_snapshot.map((a) => a.name || a).filter(Boolean).join(', ')
      if (addonNames) {
        for (const aLine of wrapWords(`+ ${addonNames}`, lineWidth - 8)) {
          pushText(padRight(`${' '.repeat(6)}${aLine}`, lineWidth))
        }
      }
    }
  }

  if (invoice.notes) {
    pushText('-'.repeat(lineWidth))
    bytes.push(ESC, 0x45, 0x01)
    for (const nLine of wrapWords(`NOTE: ${invoice.notes}`, lineWidth)) {
      pushText(nLine)
    }
    bytes.push(ESC, 0x45, 0x00)
  }

  pushText('='.repeat(lineWidth))
  bytes.push(ESC, 0x61, 0x01, ESC, 0x45, 0x01)
  pushText(`TOTAL ITEMS: ${totalQty}`)
  bytes.push(ESC, 0x45, 0x00)
  pushText('\n\n\n')

  if (cfg.beep) {
    bytes.push(ESC, 0x42, 0x02, 0x01)
  }
  bytes.push(ESC, 0x64, 0x05)
  bytes.push(GS, 0x56, 0x42, 0x18)
  return new Uint8Array(bytes)
}

export function buildEscPosReceipt(invoiceData, options = {}, logoRaster = null) {
  const cfg = { ...getPrinterConfig(), ...options }
  const { invoice = {}, business = {} } = invoiceData || {}
  const ESC = 0x1b
  const GS = 0x1d
  const bytes = []
  const lineWidth = cfg.paperWidth === '58mm' ? 32 : 44

  const pushText = (text) => {
    const encoder = new TextEncoder()
    bytes.push(...encoder.encode(`${text}\n`))
  }

  const storePhone =
    !business.phone || business.phone === '+91 94880 54036' || business.phone === '+91 7200121907'
      ? '+91 9363601907'
      : business.phone

  // Initialize printer & center all lines horizontally on paper
  bytes.push(ESC, 0x40, ESC, 0x61, 0x01)

  // Center Logo Raster (GS v 0)
  if (logoRaster && logoRaster.length > 0) {
    bytes.push(ESC, 0x61, 0x01)
    bytes.push(...logoRaster)
    pushText('')
  }

  // Center align + Bold + Double Size Brand Header
  bytes.push(ESC, 0x61, 0x01, ESC, 0x45, 0x01, GS, 0x21, 0x11)
  pushText((business.name || "CHOCO D'OR").toUpperCase())
  bytes.push(GS, 0x21, 0x00, ESC, 0x45, 0x00)

  if (business.address) {
    for (const addrLine of wrapWords(business.address, lineWidth - 2)) {
      pushText(addrLine)
    }
  }
  pushText(`Ph: ${storePhone}`)
  if (business.fssai) pushText(`FSSAI: ${business.fssai}`)
  if (business.enableGst && business.gst) pushText(`GSTIN: ${business.gst}`)
  bytes.push(ESC, 0x45, 0x01)
  pushText('*** TAX INVOICE ***')
  if (options.copyLabel) {
    pushText(`[ ${options.copyLabel} ]`)
  }
  bytes.push(ESC, 0x45, 0x00)

  // Keep centered (ESC a 1) so the fixed-width 44-char block is centered on the 80mm paper
  bytes.push(ESC, 0x61, 0x01)
  pushText('-'.repeat(lineWidth))
  pushText(formatLine(invoice.customer_name || 'Walk-in Guest', invoice.customer_mobile || '', lineWidth))
  const totalQty = (invoice.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0)
  pushText(formatLine(`Inv: ${invoice.invoice_number || ''}`, `${totalQty} Qty`, lineWidth))
  const typeOrTable = invoice.table_or_token_no
    ? `${invoice.table_or_token_no} (${(invoice.order_type || 'DINE_IN').replace(/_/g, ' ')})`
    : (invoice.order_type || 'POS').replace(/_/g, ' ')
  pushText(formatLine(formatISTDateTime(invoice.created_at || Date.now()), typeOrTable, lineWidth))
  pushText('-'.repeat(lineWidth))

  const itemCol = lineWidth === 32 ? 16 : 27
  const qtyCol = lineWidth === 32 ? 3 : 3
  const rateCol = lineWidth === 32 ? 5 : 6
  const amtCol = lineWidth - itemCol - qtyCol - rateCol

  bytes.push(ESC, 0x45, 0x01)
  pushText(`${padRight('ITEM', itemCol)}${padLeft('QTY', qtyCol)}${padLeft('RATE', rateCol)}${padLeft('AMT', amtCol)}`)
  bytes.push(ESC, 0x45, 0x00)
  pushText('-'.repeat(lineWidth))

  for (const item of invoice.items || []) {
    const singleLineName = String(item.product_name_snapshot || 'Item').trim().slice(0, itemCol - 1)
    const qty = String(item.quantity || 1)
    const rate = Number(item.unit_price_snapshot || 0).toFixed(0)
    const amt = Number(item.subtotal || 0).toFixed(2)
    pushText(`${padRight(singleLineName, itemCol)}${padLeft(qty, qtyCol)}${padLeft(rate, rateCol)}${padLeft(amt, amtCol)}`)
    const addons = Array.isArray(item.addons_snapshot) ? item.addons_snapshot : []
    for (const addon of addons) {
      const aName = String(addon.name || addon || '').trim()
      if (!aName) continue
      const aPrice = Number(addon.price || 0)
      const leftLabel = `  + ${aName}`.slice(0, lineWidth - 10)
      const rightLabel = aPrice > 0 ? `+Rs.${aPrice.toFixed(0)}` : ''
      pushText(formatLine(leftLabel, rightLabel, lineWidth))
    }
  }

  pushText('-'.repeat(lineWidth))
  pushText(formatLine('Sub Total', `Rs.${Number(invoice.subtotal || 0).toFixed(2)}`, lineWidth))
  if (Number(invoice.takeaway_extra_total || 0) > 0) {
    pushText(formatLine('Parcel Charges', `Rs.${Number(invoice.takeaway_extra_total).toFixed(2)}`, lineWidth))
  }
  if (Number(invoice.delivery_charge || 0) > 0) {
    pushText(formatLine('Delivery Fee', `Rs.${Number(invoice.delivery_charge).toFixed(2)}`, lineWidth))
  }
  if (Number(invoice.first_order_discount || 0) > 0) {
    pushText(formatLine('Discount', `-Rs.${Number(invoice.first_order_discount).toFixed(2)}`, lineWidth))
  }
  if (Number(invoice.reward_discount || 0) > 0) {
    pushText(formatLine('Reward Disc', `-Rs.${Number(invoice.reward_discount).toFixed(2)}`, lineWidth))
  }
  if (Number(invoice.extra_discount || 0) > 0) {
    pushText(formatLine('Extra Discount', `-Rs.${Number(invoice.extra_discount).toFixed(2)}`, lineWidth))
  }
  bytes.push(ESC, 0x45, 0x01)
  pushText(formatLine('TOTAL', `Rs.${Number(invoice.total_amount || 0).toFixed(2)}`, lineWidth))
  bytes.push(ESC, 0x45, 0x00)
  if (invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown)) {
    for (const part of invoice.payment_breakdown) {
      pushText(formatLine(`Paid (${part.method})`, `Rs.${Number(part.amount || 0).toFixed(2)}`, lineWidth))
    }
  } else {
    pushText(formatLine(`Paid (${invoice.payment_method || 'CASH'})`, `Rs.${Number(invoice.total_amount || 0).toFixed(2)}`, lineWidth))
  }
  pushText('-'.repeat(lineWidth))

  // Center footer (crisp native ESC/POS text, never clipped)
  bytes.push(ESC, 0x61, 0x01)
  const earnedPts = Number(invoice.royalty_points_earned ?? invoice.total_royalty_points ?? 0)
  if (earnedPts > 0) {
    bytes.push(ESC, 0x45, 0x01)
    pushText(`+${earnedPts} Loyalty Points Earned!`)
    bytes.push(ESC, 0x45, 0x00)
  }
  bytes.push(ESC, 0x45, 0x01)
  pushText(cfg.footerNote || "Thank You! Visit Again - Choco D'or")
  bytes.push(ESC, 0x45, 0x00)
  pushText(`Contact: ${storePhone}`)
  bytes.push(ESC, 0x64, 0x05)

  if (cfg.beep) {
    bytes.push(ESC, 0x42, 0x02, 0x01)
  }
  if (cfg.openDrawer) {
    bytes.push(ESC, 0x70, 0x00, 0x19, 0xfa)
  }

  // Feed & Partial cut so the entire bill clears the print head and cuts cleanly
  bytes.push(GS, 0x56, 0x42, 0x18)
  return new Uint8Array(bytes)
}

export async function printRawBytes(payload) {
  const cfg = getPrinterConfig()

  // 1. WebUSB (Caysn CN811-UEWB VID:0x4B43 PID:0x3830) — smaller chunks + drain pause to prevent buffer stall on Merchant Copy
  if (cfg.mode === 'usb' || (activeUsbDevice && activeUsbDevice.opened && activeUsbEndpointOut)) {
    if (!activeUsbDevice || !activeUsbDevice.opened) {
      await connectUsbPrinter()
    }
    const usbChunkSize = 1024
    for (let i = 0; i < payload.length; i += usbChunkSize) {
      await activeUsbDevice.transferOut(activeUsbEndpointOut, payload.slice(i, i + usbChunkSize))
      if (i + usbChunkSize < payload.length) {
        await new Promise((r) => setTimeout(r, 35))
      }
    }
    await new Promise((r) => setTimeout(r, 120))
    return
  }

  // 2. WebSerial (chunked to avoid overflowing serial printer buffer)
  if (cfg.mode === 'serial' || (activeSerialPort && activeSerialPort.writable)) {
    if (!activeSerialPort || !activeSerialPort.writable) {
      await connectThermalPrinter()
    }
    const writer = activeSerialPort.writable.getWriter()
    try {
      const serialChunkSize = 1024
      for (let i = 0; i < payload.length; i += serialChunkSize) {
        await writer.write(payload.slice(i, i + serialChunkSize))
        if (i + serialChunkSize < payload.length) {
          await new Promise((r) => setTimeout(r, 30))
        }
      }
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
      if (i + chunkSize < payload.length) {
        await new Promise((r) => setTimeout(r, 20))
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

function concatUint8Arrays(arrays) {
  const totalLen = arrays.reduce((sum, a) => sum + a.length, 0)
  const out = new Uint8Array(totalLen)
  let offset = 0
  for (const arr of arrays) {
    out.set(arr, offset)
    offset += arr.length
  }
  return out
}

const KOT_PRINTED_STORAGE_KEY = 'chocodor_kot_printed_ids'

export function markKotPrinted(orderId) {
  if (!orderId) return
  try {
    const raw = localStorage.getItem(KOT_PRINTED_STORAGE_KEY)
    const list = raw ? JSON.parse(raw) : []
    const next = [orderId, ...list.filter((id) => id !== orderId)].slice(0, 100)
    localStorage.setItem(KOT_PRINTED_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

export function isKotPrinted(orderId) {
  if (!orderId) return false
  try {
    const raw = localStorage.getItem(KOT_PRINTED_STORAGE_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) && list.includes(orderId)
  } catch {
    return false
  }
}

const KOT_PRINTED_ITEMS_KEY = 'chocodor_kot_printed_items'

function getItemSignature(item) {
  const id = item.productId || item.product_id || item.id || item.name
  const addons = (item.addons || item.addons_snapshot || [])
    .map((a) => `${a.name || a}:${Number(a.price || 0)}`)
    .sort()
    .join(',')
  const mode = item.itemOrderType || 'DEFAULT'
  return `${id}__${mode}__${addons}`
}

export function saveKotPrintedItems(orderId, items = []) {
  if (!orderId) return
  try {
    const raw = localStorage.getItem(KOT_PRINTED_ITEMS_KEY)
    const map = raw ? JSON.parse(raw) : {}
    const counts = {}
    for (const it of items) {
      const sig = getItemSignature(it)
      counts[sig] = (counts[sig] || 0) + Number(it.quantity || 1)
    }
    map[orderId] = counts
    localStorage.setItem(KOT_PRINTED_ITEMS_KEY, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

export function getKotDeltaItems(orderId, currentItems = []) {
  if (!orderId) return currentItems
  try {
    const raw = localStorage.getItem(KOT_PRINTED_ITEMS_KEY)
    const map = raw ? JSON.parse(raw) : {}
    const prevCounts = map[orderId]
    if (!prevCounts) return currentItems
    const seen = {}
    const delta = []
    for (const it of currentItems) {
      const sig = getItemSignature(it)
      const curQty = Number(it.quantity || 1)
      const prevQty = Number(prevCounts[sig] || 0)
      const alreadyAccounted = seen[sig] || 0
      seen[sig] = alreadyAccounted + curQty
      const netPrevLeft = Math.max(0, prevQty - alreadyAccounted)
      const addedQty = Math.max(0, curQty - netPrevLeft)
      if (addedQty > 0) {
        delta.push({
          ...it,
          product_name_snapshot: it.product_name_snapshot || it.name,
          addons_snapshot: it.addons_snapshot || it.addons || [],
          quantity: addedQty,
        })
      }
    }
    return delta
  } catch {
    return currentItems
  }
}

export async function printInvoiceDirect(invoiceData, options = {}) {
  const cfg = getPrinterConfig()
  const printMode = options.printMode || 'all' // 'all' | 'kot_only' | 'bills_only'
  const parts = []

  if (printMode === 'kot_only') {
    parts.push(buildEscPosKot(invoiceData, { kotItemsOverride: options.kotItemsOverride }))
    await printRawBytes(concatUint8Arrays(parts))
    return
  }

  if (printMode === 'all' && cfg.printKotFirst) {
    parts.push(buildEscPosKot(invoiceData, { kotItemsOverride: options.kotItemsOverride }))
  }

  const logoRaster = await getLogoEscPosRaster(cfg.paperWidth === '58mm' ? 128 : 168)
  if (cfg.printMerchantCopy) {
    parts.push(buildEscPosReceipt(invoiceData, { copyLabel: 'CUSTOMER COPY' }, logoRaster))
    parts.push(buildEscPosReceipt(invoiceData, { copyLabel: 'MERCHANT COPY' }, logoRaster))
  } else {
    const receipt = buildEscPosReceipt(invoiceData, {}, logoRaster)
    const copies = Math.min(Math.max(1, Number(cfg.copies || 1)), 3)
    for (let c = 0; c < copies; c++) {
      parts.push(receipt)
    }
  }

  // Print each ticket sequentially with a short pause so the printer finishes cutting each copy without buffer stalls
  for (let idx = 0; idx < parts.length; idx++) {
    await printRawBytes(parts[idx])
    if (idx < parts.length - 1) {
      await new Promise((r) => setTimeout(r, 450))
    }
  }
}

export async function testTcpPrinter(host, port = 9100) {
  return apiRequest('/pos/test-tcp', {
    method: 'POST',
    isAdmin: true,
    body: { host, port: Number(port) || 9100, printTest: true },
  })
}
