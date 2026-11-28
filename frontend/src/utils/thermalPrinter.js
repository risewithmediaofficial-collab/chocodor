/**
 * Direct ESC/POS Thermal Printer utility using WebSerial API (Chrome/Edge).
 * Allows silent, dialog-free receipt printing when a USB/Serial thermal printer is paired.
 */

let activePort = null

export function isDirectPrintSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator
}

export function isPrinterConnected() {
  return Boolean(activePort && (activePort.writable || activePort.readable))
}

export async function connectThermalPrinter(baudRate = 9600) {
  if (!isDirectPrintSupported()) {
    throw new Error('Direct USB/Serial printing requires Chrome/Edge over HTTPS or localhost.')
  }
  const port = await navigator.serial.requestPort()
  if (!port.readable && !port.writable) {
    await port.open({ baudRate })
  }
  activePort = port
  return port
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

export function buildEscPosReceipt(invoiceData) {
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
    pushText(`+${invoice.total_royalty_points} Royalty Points Earned!`)
  }
  pushText("Thank You! Visit Again - Choco D'or")
  pushText(`Helpline: ${storePhone}`)
  pushText('\n\n\n')

  // Partial cut
  bytes.push(GS, 0x56, 0x42, 0x00)
  return new Uint8Array(bytes)
}

export async function printInvoiceDirect(invoiceData) {
  if (!isPrinterConnected()) {
    await connectThermalPrinter()
  }
  const writer = activePort.writable.getWriter()
  try {
    const payload = buildEscPosReceipt(invoiceData)
    await writer.write(payload)
  } finally {
    writer.releaseLock()
  }
}
