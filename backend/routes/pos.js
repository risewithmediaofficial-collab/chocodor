import express from 'express'
import crypto from 'node:crypto'
import net from 'node:net'
import bcrypt from 'bcryptjs'
import QRCode from 'qrcode'
import { Customer, RoyaltyMember, Order, Invoice } from '../models/index.js'
import { createOrder, updatePosOrder, updateOrderStatus, getOrderById } from '../services/orderService.js'
import { generateCustomerQR } from '../services/qrService.js'
import {
  initiateTransaction,
  fetchTransactionStatus,
  mockInitiateTransaction,
  mockFetchTransactionStatus,
} from '../services/pinelabs.js'

const router = express.Router()

// Fast Offline Customer Lookup by Mobile / Name / Royalty ID
router.get('/customers/search', async (req, res) => {
  try {
    const { q = '' } = req.query
    const term = q.trim().toLowerCase()

    if (!term || term.length < 2) {
      return res.json({ customers: [] })
    }

    const regex = new RegExp(term, 'i')

    // Find matching members
    const matchingMembers = await RoyaltyMember.find({ royalty_id: regex }).lean()
    const memberCustIds = matchingMembers.map((m) => m.customer_id)

    const customers = await Customer.find({
      $or: [{ name: regex }, { mobile: regex }, { id: { $in: memberCustIds } }],
    })
      .limit(10)
      .lean()

    const custIds = customers.map((c) => c.id)
    const members = await RoyaltyMember.find({ customer_id: { $in: custIds } }).lean()
    const memberMap = {}
    for (const m of members) memberMap[m.customer_id] = m

    const result = customers.map((c) => {
      const m = memberMap[c.id] || {}
      return {
        id: c.id,
        name: c.name,
        email: c.email,
        mobile: c.mobile,
        royalty_id: m.royalty_id || '',
        current_points: m.current_points || 0,
        tier: m.tier || 'MEMBER',
      }
    })

    res.json({ customers: result })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Fast POS Customer Creation & Instant QR Pass Generation
router.post('/customers', async (req, res) => {
  try {
    const { name, mobile, email = '', address = '' } = req.body

    if (!name || !name.trim()) return res.status(400).json({ error: 'Customer name is required' })
    if (!mobile || !mobile.trim()) return res.status(400).json({ error: 'Mobile number is required' })

    const cleanMobile = mobile.replace(/\D/g, '')
    if (cleanMobile.length !== 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number' })
    }

    // Check if customer already exists with this mobile
    let existing = await Customer.findOne({ mobile: cleanMobile }).lean()
    if (existing) {
      const member = await RoyaltyMember.findOne({ customer_id: existing.id }).lean()
      return res.status(200).json({
        success: true,
        isExisting: true,
        customer: {
          id: existing.id,
          name: existing.name,
          mobile: existing.mobile,
          email: existing.email,
          royalty_id: member?.royalty_id || 'CDR-000001',
          current_points: member?.current_points || 0,
          tier: member?.tier || 'GOLD MEMBER',
        },
      })
    }

    const customerId = `cust_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
    const memberId = `mem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
    const now = new Date().toISOString()

    const count = (await RoyaltyMember.countDocuments()) + 1
    const royaltyId = `CDR-${String(count).padStart(6, '0')}`

    const savedAddresses = address ? [{ street: address.trim(), isDefault: true }] : []

    const passwordHash = bcrypt.hashSync(cleanMobile, 10)

    await Customer.create({
      id: customerId,
      name: name.trim(),
      email: email ? email.trim() : `${cleanMobile}@chocodor.in`,
      mobile: cleanMobile,
      password_hash: passwordHash,
      must_change_password: true,
      saved_addresses: savedAddresses,
      created_at: now,
    })

    await RoyaltyMember.create({
      id: memberId,
      customer_id: customerId,
      royalty_id: royaltyId,
      current_points: 0,
      lifetime_points: 0,
      points_redeemed: 0,
      tier: 'GOLD MEMBER',
      created_at: now,
    })

    res.status(201).json({
      success: true,
      customer: {
        id: customerId,
        name: name.trim(),
        mobile: cleanMobile,
        email: email ? email.trim() : `${cleanMobile}@chocodor.in`,
        royalty_id: royaltyId,
        current_points: 0,
        lifetime_points: 0,
        tier: 'GOLD MEMBER',
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Fast POS Order Creation, Instant Auto-Account & QR Pass Generation
 */
router.post('/orders', async (req, res) => {
  try {
    const {
      customerId: incomingCustomerId,
      customerName = 'Walk-in Guest',
      customerMobile = '9999999999',
      orderType = 'DINE_IN',
      items,
      appliedRewardCode = null,
      applyFirstOrderOffer = false,
      redeemPoints = 0,
      extraDiscount = 0,
      isStaffPurchase = false,
      paymentMethod = 'CASH',
      paymentBreakdown = [],
      posStaffId = 'COUNTER-1',
      tableOrTokenNo = '',
      notes = '',
      autoComplete = false,
      holdBill = false,
      skipKot = false,
    } = req.body

    const cleanMobile = String(customerMobile).replace(/\D/g, '')
    let finalCustomerId = incomingCustomerId

    // Auto-detect or auto-create customer account for real mobile numbers
    if (cleanMobile.length === 10 && cleanMobile !== '9999999999') {
      let existingCust = await Customer.findOne({ mobile: cleanMobile }).lean()
      if (!existingCust) {
        finalCustomerId = `cust_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
        const memberId = `mem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
        const now = new Date().toISOString()

        const count = (await RoyaltyMember.countDocuments()) + 1
        const royaltyId = `CDR-${String(count).padStart(6, '0')}`
        const passwordHash = bcrypt.hashSync(cleanMobile, 10)

        await Customer.create({
          id: finalCustomerId,
          name: customerName.trim(),
          email: `${cleanMobile}@chocodor.in`,
          mobile: cleanMobile,
          password_hash: passwordHash,
          must_change_password: true,
          saved_addresses: [],
          created_at: now,
        })

        await RoyaltyMember.create({
          id: memberId,
          customer_id: finalCustomerId,
          royalty_id: royaltyId,
          current_points: 0,
          lifetime_points: 0,
          points_redeemed: 0,
          tier: 'GOLD MEMBER',
          created_at: now,
        })
      } else {
        finalCustomerId = existingCust.id
      }
    }

    const order = await createOrder({
      customerId: finalCustomerId || null,
      customerName: customerName.trim(),
      customerMobile: cleanMobile.length === 10 ? cleanMobile : customerMobile.trim(),
      orderSource: 'OFFLINE',
      orderType,
      items,
      appliedRewardCode,
      applyFirstOrderOffer,
      redeemPoints,
      extraDiscount,
      isStaffPurchase,
      paymentMethod,
      paymentBreakdown,
      deferPayment: holdBill,
      skipKot,
      posStaffId,
      tableOrTokenNo,
      notes: holdBill ? `${notes || ''}${notes ? '\n' : ''}Bill held at POS - unpaid walk-in / settle after KOT.` : notes,
    })

    let finalOrder = order
    if (holdBill) {
      finalOrder = await getOrderById(order.id)
    } else if (autoComplete) {
      finalOrder = await updateOrderStatus(order.id, 'COMPLETED', 'POS_STAFF', 'Completed at Billing Counter')
    } else {
      await Order.updateOne({ id: order.id }, { payment_status: 'PAID' })
      await Invoice.updateOne({ order_id: order.id }, { payment_status: 'PAID' })
      finalOrder = await getOrderById(order.id)
    }

    // Generate or fetch QR Token for this customer if identified
    let qrDetails = null
    if (finalCustomerId) {
      try {
        qrDetails = await generateCustomerQR(finalCustomerId)
      } catch (e) {
        console.error('QR generation error in POS order:', e)
      }
    }

    let customerDetails = null
    if (finalCustomerId) {
      const c = await Customer.findOne({ id: finalCustomerId }).lean()
      const m = await RoyaltyMember.findOne({ customer_id: finalCustomerId }).lean()
      customerDetails = {
        id: c?.id,
        name: c?.name,
        mobile: c?.mobile,
        royalty_id: m?.royalty_id || '',
        current_points: m?.current_points || 0,
      }
    }

    res.status(201).json({
      success: true,
      order: finalOrder,
      invoice: finalOrder.invoice,
      kot: finalOrder.kot,
      qr: qrDetails,
      customer: customerDetails,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Fetch full POS Order for editing (Hold Bill or Settled Bill)
router.get('/orders/:id', async (req, res) => {
  try {
    const order = await getOrderById(req.params.id)
    if (!order) return res.status(404).json({ error: 'Order not found' })
    res.json({ success: true, order })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Update / Edit an existing POS Order (Hold Bill or Settled Bill)
router.put('/orders/:id', async (req, res) => {
  try {
    const {
      customerId,
      customerName = 'Walk-in Guest',
      customerMobile = '9999999999',
      orderType = 'DINE_IN',
      items,
      extraDiscount = 0,
      paymentMethod = 'CASH',
      paymentBreakdown = [],
      tableOrTokenNo = '',
      notes = '',
      autoComplete = false,
      holdBill = false,
      skipKot = false,
    } = req.body

    const cleanMobile = String(customerMobile || '').replace(/\D/g, '')
    let finalCustomerId = customerId

    if (cleanMobile.length === 10 && cleanMobile !== '9999999999' && !finalCustomerId) {
      const existingCust = await Customer.findOne({ mobile: cleanMobile }).lean()
      if (existingCust) finalCustomerId = existingCust.id
    }

    const updatedOrder = await updatePosOrder(req.params.id, {
      customerId: finalCustomerId,
      customerName,
      customerMobile: cleanMobile.length === 10 ? cleanMobile : customerMobile,
      orderType,
      items,
      extraDiscount,
      paymentMethod,
      paymentBreakdown,
      deferPayment: holdBill,
      autoComplete: !holdBill && autoComplete,
      skipKot: Boolean(skipKot),
      tableOrTokenNo,
      notes,
    })

    let customerDetails = null
    if (updatedOrder.customer_id) {
      const c = await Customer.findOne({ id: updatedOrder.customer_id }).lean()
      const m = await RoyaltyMember.findOne({ customer_id: updatedOrder.customer_id }).lean()
      if (c) {
        customerDetails = {
          id: c.id,
          name: c.name,
          mobile: c.mobile,
          royalty_id: m?.royalty_id || '',
          current_points: m?.current_points || 0,
        }
      }
    }

    res.json({
      success: true,
      order: updatedOrder,
      invoice: updatedOrder.invoice,
      kot: updatedOrder.kot,
      customer: customerDetails,
    })
  } catch (err) {
    console.error('POS Order update error:', err)
    res.status(400).json({ error: err.message })
  }
})

// ─── Pine Labs Plutus Cloud — Initiate Terminal Payment ──────────────────────
/**
 * POST /pos/pinelabs/initiate
 * Body: { amount: number, orderId: string }
 *
 * Sends the transaction to Pine Labs Cloud. The physical Plutus terminal will
 * automatically display the payment prompt. Returns a PTRID to track status.
 */
router.post('/pinelabs/initiate', async (req, res) => {
  try {
    const { amount, orderId } = req.body

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'A valid amount is required to initiate Pine Labs payment.' })
    }

    const useMock = process.env.PINELABS_MOCK === 'true'

    const result = useMock
      ? await mockInitiateTransaction({ amount, orderId })
      : await initiateTransaction({ amount, orderId })

    res.json({
      success: true,
      ptrid: result.ptrid,
      transactionNumber: result.transactionNumber,
      sequenceNumber: result.sequenceNumber,
      mock: useMock,
    })
  } catch (err) {
    console.error('[Pine Labs] Initiate error:', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ─── Pine Labs Plutus Cloud — Poll Transaction Status ────────────────────────
/**
 * GET /pos/pinelabs/status/:ptrid
 *
 * Polls Pine Labs Cloud for the current status of a transaction.
 * The frontend calls this every few seconds until approved or failed.
 */
router.get('/pinelabs/status/:ptrid', async (req, res) => {
  try {
    const { ptrid } = req.params

    if (!ptrid) {
      return res.status(400).json({ error: 'PTRID is required.' })
    }

    const useMock = process.env.PINELABS_MOCK === 'true'

    const result = useMock
      ? await mockFetchTransactionStatus({ ptrid })
      : await fetchTransactionStatus({ ptrid })

    res.json({
      success: true,
      approved: result.approved,
      pending: result.pending,
      status: result.status,
      responseCode: result.responseCode,
      responseMessage: result.responseMessage,
      transactionData: result.transactionData,
      mock: useMock,
    })
  } catch (err) {
    console.error('[Pine Labs] Status error:', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ─── Thermal Printer Raw TCP ESC/POS (Port 9100 for Caysn CN811-UEWB) ────────
function sendTcpEscPos(host, port, buffer, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket()
    let settled = false
    const finish = (err) => {
      if (settled) return
      settled = true
      socket.destroy()
      if (err) reject(err)
      else resolve({ ok: true })
    }
    socket.setTimeout(timeoutMs)
    socket.on('timeout', () => finish(new Error(`Printer TCP timeout connecting to ${host}:${port}`)))
    socket.on('error', (err) => finish(new Error(`Printer TCP error (${host}:${port}): ${err.message}`)))
    socket.connect(Number(port) || 9100, host, () => {
      if (!buffer || buffer.length === 0) {
        socket.end(() => finish(null))
        return
      }
      socket.write(buffer, () => {
        socket.end(() => finish(null))
      })
    })
  })
}

router.post('/print-tcp', async (req, res) => {
  try {
    const {
      host = process.env.THERMAL_PRINTER_HOST || '192.168.1.100',
      port = Number(process.env.THERMAL_PRINTER_PORT || 9100),
      base64Payload,
    } = req.body || {}
    if (!host) return res.status(400).json({ error: 'Printer host/IP is required' })
    if (!base64Payload) return res.status(400).json({ error: 'base64Payload is required' })

    const buffer = Buffer.from(base64Payload, 'base64')
    await sendTcpEscPos(String(host).trim(), Number(port) || 9100, buffer)
    res.json({ success: true, host, port: Number(port) || 9100, bytes: buffer.length })
  } catch (err) {
    res.status(422).json({
      error: `${err.message}. Note: Cloud server cannot reach private LAN IP (${req.body?.host || '192.168.1.100'}) directly — use Browser 80mm/AirPrint on iPad, RawBT/BLE on Android, or run backend on your shop LAN.`,
    })
  }
})

router.post('/test-tcp', async (req, res) => {
  try {
    const {
      host = process.env.THERMAL_PRINTER_HOST || '192.168.1.100',
      port = Number(process.env.THERMAL_PRINTER_PORT || 9100),
      printTest = true,
    } = req.body || {}
    if (!host) return res.status(400).json({ error: 'Printer host/IP is required' })

    const testSlip = printTest
      ? Buffer.concat([
          Buffer.from([0x1b, 0x40, 0x1b, 0x61, 0x01, 0x1b, 0x45, 0x01]),
          Buffer.from("CHOCO D'OR POS\nCN811-UEWB TEST PRINT\n", 'ascii'),
          Buffer.from([0x1b, 0x45, 0x00]),
          Buffer.from(`TCP ${host}:${port} OK\n${new Date().toLocaleString()}\n\n\n`, 'ascii'),
          Buffer.from([0x1b, 0x42, 0x02, 0x01, 0x1d, 0x56, 0x42, 0x00]),
        ])
      : Buffer.alloc(0)

    await sendTcpEscPos(String(host).trim(), Number(port) || 9100, testSlip)
    res.json({ success: true, message: `Connected to ${host}:${port}` })
  } catch (err) {
    res.status(422).json({
      error: `${err.message}. Note: Cloud server cannot reach private LAN IP (${req.body?.host || '192.168.1.100'}) directly — use Browser 80mm/AirPrint on iPad, RawBT/BLE on Android, or run backend on your shop LAN.`,
    })
  }
})

// Generate UPI Payment QR Code for POS
router.get('/upi-qr', async (req, res) => {
  try {
    const upiId = String(req.query.upiId || 'Q053745140@ybl').trim()
    const amount = Math.max(0, Number(req.query.amount || 0))
    if (!upiId) return res.status(400).json({ error: 'UPI ID is required' })

    const params = new URLSearchParams({
      pa: upiId,
      pn: "Choco D'or",
      cu: 'INR',
    })
    if (amount > 0) {
      params.set('am', amount.toFixed(2))
    }
    const upiUri = `upi://pay?${params.toString()}`
    const qrImage = await QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      color: { dark: '#101828', light: '#FFFFFF' },
    })

    res.json({ upiId, amount, upiUri, qrImage })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
