import QRCode from 'qrcode'
import logoImg from '../assets/logo.jpg'
import { formatISTDateTime } from './dateTime'

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function canvasToPdfBlob(canvas, pageWidthPt = 595) {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94)
  const base64 = dataUrl.split(',')[1]
  const binStr = atob(base64)
  const jpegBytes = new Uint8Array(binStr.length)
  for (let i = 0; i < binStr.length; i++) {
    jpegBytes[i] = binStr.charCodeAt(i)
  }

  const imgW = canvas.width
  const imgH = canvas.height
  const pageW = pageWidthPt
  const pageH = Number(((imgH / imgW) * pageW).toFixed(2))

  const encoder = new TextEncoder()
  const chunks = []
  const offsets = [0]
  let bytePos = 0

  const pushStr = (s) => {
    const b = encoder.encode(s)
    chunks.push(b)
    bytePos += b.length
  }
  const pushBytes = (b) => {
    chunks.push(b)
    bytePos += b.length
  }

  pushStr('%PDF-1.4\n')

  offsets.push(bytePos)
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  offsets.push(bytePos)
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n')

  offsets.push(bytePos)
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  )

  offsets.push(bytePos)
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  )
  pushBytes(jpegBytes)
  pushStr('\nendstream\nendobj\n')

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im1 Do\nQ\n`
  offsets.push(bytePos)
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`)

  const xrefOffset = bytePos
  pushStr('xref\n0 6\n0000000000 65535 f \n')
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`)

  return new Blob(chunks, { type: 'application/pdf' })
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function downloadInvoicePdf(invoiceData) {
  const { invoice = {}, business = {} } = invoiceData || {}
  const items = invoice.items || []
  const storeAddress =
    business.address ||
    'Royakottai flyover, near SBI Bank, Londenpet, Krishnagiri, Bayanapalli, Tamil Nadu 635001'
  const storePhone =
    !business.phone || business.phone === '+91 94880 54036' || business.phone === '+91 7200121907'
      ? '+91 9363601907'
      : business.phone
  const storeFssai = business.fssai || '22418107000384'
  const storeGst = business.gst || '33ADEPA2229C2ZG'

  const W = 900
  const pad = 56
  const rowH = 38
  const extraRows =
    (business.enableGst ? 2 : 0) +
    (invoice.delivery_charge > 0 ? 1 : 0) +
    (invoice.first_order_discount > 0 ? 1 : 0) +
    (invoice.reward_discount > 0 ? 1 : 0) +
    (invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown)
      ? invoice.payment_breakdown.length
      : 1)
  const H = Math.max(920, 560 + items.length * rowH + extraRows * 32)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)

  // Top burgundy accent bar
  ctx.fillStyle = '#5B2333'
  ctx.fillRect(0, 0, W, 14)

  let y = 44
  const logo = await loadImage(logoImg)
  if (logo) {
    ctx.drawImage(logo, W / 2 - 38, y, 76, 76)
    y += 94
  }

  ctx.fillStyle = '#2B1712'
  ctx.textAlign = 'center'
  ctx.font = 'bold 30px Arial, sans-serif'
  ctx.fillText((business.name || "CHOCO D'OR").toUpperCase(), W / 2, y)
  y += 28

  ctx.fillStyle = '#475467'
  ctx.font = '15px Arial, sans-serif'
  for (const addrLine of wrapCanvasText(ctx, storeAddress, W - pad * 2)) {
    ctx.fillText(addrLine, W / 2, y)
    y += 20
  }
  ctx.fillText(`Ph: ${storePhone}  |  FSSAI: ${storeFssai}`, W / 2, y)
  y += 20
  if (business.enableGst) {
    ctx.fillText(`GSTIN: ${storeGst}`, W / 2, y)
    y += 20
  }

  y += 10
  ctx.fillStyle = '#5B2333'
  ctx.font = 'bold 18px Arial, sans-serif'
  ctx.fillText('TAX INVOICE', W / 2, y)
  y += 24

  // Divider
  ctx.strokeStyle = '#D0D5DD'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(pad, y)
  ctx.lineTo(W - pad, y)
  ctx.stroke()
  y += 28

  // Metadata
  ctx.fillStyle = '#101828'
  ctx.font = 'bold 16px Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(`Customer: ${(invoice.customer_name || 'Guest').toUpperCase()}`, pad, y)
  ctx.textAlign = 'right'
  ctx.fillText(invoice.customer_mobile || '', W - pad, y)
  y += 24

  ctx.font = '15px Arial, sans-serif'
  ctx.fillStyle = '#475467'
  ctx.textAlign = 'left'
  ctx.fillText(`Invoice #: ${invoice.invoice_number || ''}`, pad, y)
  ctx.textAlign = 'right'
  const totalQty = items.reduce((s, i) => s + Number(i.quantity || 1), 0)
  ctx.fillText(`Items: ${totalQty} Qty`, W - pad, y)
  y += 24

  ctx.textAlign = 'left'
  ctx.fillText(`Date: ${formatISTDateTime(invoice.created_at || Date.now())}`, pad, y)
  ctx.textAlign = 'right'
  const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  ctx.fillText(invoice.table_or_token_no ? `${invoice.table_or_token_no} (${orderTypeLabel})` : orderTypeLabel, W - pad, y)
  y += 24

  // Table header
  ctx.fillStyle = '#FBF3F5'
  ctx.fillRect(pad, y, W - pad * 2, 34)
  ctx.fillStyle = '#5B2333'
  ctx.font = 'bold 15px Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('ITEM', pad + 10, y + 22)
  ctx.textAlign = 'center'
  ctx.fillText('QTY', W - 270, y + 22)
  ctx.textAlign = 'right'
  ctx.fillText('RATE', W - 155, y + 22)
  ctx.fillText('AMOUNT', W - pad - 10, y + 22)
  y += 46

  // Items
  ctx.fillStyle = '#101828'
  ctx.font = '15px Arial, sans-serif'
  for (const item of items) {
    const itemName = String(item.product_name_snapshot || item.name || 'Item').slice(0, 40)
    const qty = String(item.quantity || 1)
    const rate = Number(item.unit_price_snapshot || item.price || 0).toFixed(0)
    const amt = Number((item.unit_price_snapshot || item.price || 0) * (item.quantity || 1)).toFixed(2)

    ctx.textAlign = 'left'
    ctx.fillText(itemName, pad + 10, y)
    ctx.textAlign = 'center'
    ctx.fillText(qty, W - 270, y)
    ctx.textAlign = 'right'
    ctx.fillText(`Rs.${rate}`, W - 155, y)
    ctx.fillText(`Rs.${amt}`, W - pad - 10, y)
    y += rowH
  }

  ctx.strokeStyle = '#EAECF0'
  ctx.beginPath()
  ctx.moveTo(pad, y - 10)
  ctx.lineTo(W - pad, y - 10)
  ctx.stroke()
  y += 16

  const drawSummaryRow = (label, val, bold = false, color = '#344054') => {
    ctx.fillStyle = color
    ctx.font = `${bold ? 'bold 19px' : '15px'} Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText(label, pad + 10, y)
    ctx.textAlign = 'right'
    ctx.fillText(val, W - pad - 10, y)
    y += bold ? 34 : 26
  }

  const taxableSubtotal = Number(invoice.subtotal || invoice.total_amount || 0)
  drawSummaryRow('Sub Total', `Rs.${taxableSubtotal.toFixed(2)}`)
  if (business.enableGst) {
    drawSummaryRow('CGST 2.5%', `Rs.${(taxableSubtotal * 0.025).toFixed(2)}`)
    drawSummaryRow('SGST 2.5%', `Rs.${(taxableSubtotal * 0.025).toFixed(2)}`)
  }
  if (invoice.delivery_charge > 0) {
    drawSummaryRow('Delivery Fee', `Rs.${Number(invoice.delivery_charge).toFixed(2)}`)
  }
  if (invoice.first_order_discount > 0) {
    drawSummaryRow('Discount', `-Rs.${Number(invoice.first_order_discount).toFixed(2)}`, false, '#15803D')
  }
  if (invoice.reward_discount > 0) {
    drawSummaryRow('Reward Discount', `-Rs.${Number(invoice.reward_discount).toFixed(2)}`, false, '#15803D')
  }

  const roundedTotal = Math.round(Number(invoice.total_amount || 0))
  y += 4
  ctx.fillStyle = '#5B2333'
  ctx.fillRect(pad, y - 22, W - pad * 2, 40)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 19px Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('TOTAL PAID', pad + 14, y + 4)
  ctx.textAlign = 'right'
  ctx.fillText(`Rs.${roundedTotal.toFixed(2)}`, W - pad - 14, y + 4)
  y += 42

  if (invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown)) {
    for (const part of invoice.payment_breakdown) {
      drawSummaryRow(`Paid (${part.method})`, `Rs.${Number(part.amount || 0).toFixed(2)}`)
    }
  } else {
    drawSummaryRow(`Paid (${invoice.payment_method || 'UPI'})`, `Rs.${roundedTotal.toFixed(2)}`)
  }

  y += 16
  ctx.textAlign = 'center'
  if (Number(invoice.royalty_points_earned || 0) > 0) {
    ctx.fillStyle = '#5B2333'
    ctx.font = 'bold 16px Arial, sans-serif'
    ctx.fillText(`+${invoice.royalty_points_earned} Loyalty Points Earned!`, W / 2, y)
    y += 26
  }
  ctx.fillStyle = '#344054'
  ctx.font = 'bold 15px Arial, sans-serif'
  ctx.fillText("Thank You! Visit Again — Choco D'or", W / 2, y)
  y += 22
  ctx.fillStyle = '#667085'
  ctx.font = '13px Arial, sans-serif'
  ctx.fillText(`Contact: ${storePhone}`, W / 2, y)

  const blob = canvasToPdfBlob(canvas, 595)
  triggerDownload(blob, `ChocoDor_Invoice_${invoice.invoice_number || 'Bill'}.pdf`)
}

export async function downloadLoyaltyCardPdf({ customer, royalty, cardData }) {
  const W = 1050
  const H = 620
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Luxury Burgundy Background
  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#3B1520')
  grad.addColorStop(0.55, '#5B2333')
  grad.addColorStop(1, '#2B1712')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Gold border frame
  ctx.strokeStyle = '#F0C14B'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, W - 48, H - 48)

  // Logo
  const logo = await loadImage(logoImg)
  if (logo) {
    ctx.drawImage(logo, 56, 52, 82, 82)
  }

  ctx.fillStyle = '#FAF6F0'
  ctx.textAlign = 'left'
  ctx.font = 'bold 34px Georgia, serif'
  ctx.fillText("CHOCO D'OR", 156, 90)
  ctx.fillStyle = '#F0C14B'
  ctx.font = 'bold 16px Arial, sans-serif'
  ctx.fillText('OFFICIAL DIGITAL LOYALTY CARD', 156, 120)

  // Tier Pill
  const tierText = (royalty?.tier || 'GOLD MEMBER').toUpperCase()
  ctx.fillStyle = 'rgba(240, 193, 75, 0.2)'
  ctx.fillRect(W - 270, 56, 210, 42)
  ctx.strokeStyle = '#F0C14B'
  ctx.lineWidth = 1.5
  ctx.strokeRect(W - 270, 56, 210, 42)
  ctx.fillStyle = '#F0C14B'
  ctx.textAlign = 'center'
  ctx.font = 'bold 16px Arial, sans-serif'
  ctx.fillText(tierText, W - 165, 83)

  // Loyalty Number
  const loyaltyId = cardData?.royaltyId || royalty?.royaltyId || 'CDR-000101'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(250,246,240,0.72)'
  ctx.font = 'bold 14px Arial, sans-serif'
  ctx.fillText('LOYALTY ID', 56, 230)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 42px monospace'
  ctx.fillText(loyaltyId, 56, 280)

  // Member Name & Mobile
  ctx.fillStyle = 'rgba(250,246,240,0.72)'
  ctx.font = 'bold 14px Arial, sans-serif'
  ctx.fillText('MEMBER NAME', 56, 360)
  ctx.fillStyle = '#FAF6F0'
  ctx.font = 'bold 28px Arial, sans-serif'
  ctx.fillText((customer?.name || 'Member').toUpperCase(), 56, 398)

  if (customer?.mobile) {
    ctx.fillStyle = 'rgba(250,246,240,0.85)'
    ctx.font = '18px Arial, sans-serif'
    ctx.fillText(`Mobile: ${customer.mobile}`, 56, 430)
  }

  // Points Balance
  const pts = Number(cardData?.currentPoints ?? royalty?.currentPoints ?? 0)
  ctx.fillStyle = 'rgba(250,246,240,0.72)'
  ctx.font = 'bold 14px Arial, sans-serif'
  ctx.fillText('AVAILABLE BALANCE', 56, 505)
  ctx.fillStyle = '#F0C14B'
  ctx.font = 'bold 38px Arial, sans-serif'
  ctx.fillText(`${pts} PTS (Rs.${pts} Value)`, 56, 548)

  // QR Code on right
  const qrPayload = cardData?.qrToken || loyaltyId
  try {
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 2,
      color: { dark: '#2B1712', light: '#FFFFFF' },
    })
    const qrImg = await loadImage(qrDataUrl)
    if (qrImg) {
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(W - 296, 230, 236, 236)
      ctx.drawImage(qrImg, W - 286, 240, 216, 216)
      ctx.fillStyle = 'rgba(250,246,240,0.85)'
      ctx.textAlign = 'center'
      ctx.font = 'bold 14px Arial, sans-serif'
      ctx.fillText('SCAN AT COUNTER', W - 178, 495)
    }
  } catch {
    // ignore qr fallback
  }

  const blob = canvasToPdfBlob(canvas, 595)
  triggerDownload(blob, `ChocoDor_Loyalty_Card_${loyaltyId}.pdf`)
}
