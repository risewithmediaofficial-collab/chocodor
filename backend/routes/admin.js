import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'
import {
  Admin,
  Customer,
  RoyaltyMember,
  RoyaltyTransaction,
  Category,
  RawMaterial,
  CategoryMaterial,
  StockMovement,
  Product,
  Order,
  OrderItem,
  KOT,
  Invoice,
  StoreSetting,
  Reward,
  RewardRedemption,
  ProductReview,
  OrderStatusHistory,
  QRToken,
  DiningTable,
  Expense,
  PurchaseEntry,
  WastageEntry,
  CashierShift,
  CustomerFeedback,
  StaffAttendance,
} from '../models/index.js'
import { updateOrderStatus, getOrderById, getLiveOrders, settleOrderPayment } from '../services/orderService.js'
import { manualPointAdjustment } from '../services/royaltyService.js'
import { JWT_SECRET } from './auth.js'

const router = express.Router()

const DEFAULT_ROLE_PERMISSIONS = {
  SUPER_ADMIN: ['*'],
  ADMIN: ['dashboard', 'pos', 'orders', 'kot', 'hold-bills', 'stock', 'operations', 'products', 'customers', 'royalty', 'rewards', 'reports', 'settings', 'staff'],
  BILLING_STAFF: ['dashboard', 'pos', 'orders', 'hold-bills'],
  KITCHEN_STAFF: ['dashboard', 'kot', 'orders'],
}

function getEffectivePermissions(admin) {
  if (admin.role === 'SUPER_ADMIN') return ['*']
  if (Array.isArray(admin.permissions) && admin.permissions.length > 0) return admin.permissions
  return DEFAULT_ROLE_PERMISSIONS[admin.role] || ['dashboard']
}

function isAdminRole(role) {
  return role === 'SUPER_ADMIN' || role === 'ADMIN'
}

function superAdminOnly(req, res, next) {
  if (req.admin?.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Only super admin can manage staff access' })
  }
  next()
}

function getRoutePermission(path) {
  if (path.startsWith('/products-daily-menu')) return 'products'
  const segment = path.split('/').filter(Boolean)[0]
  const map = {
    dashboard: 'dashboard',
    orders: 'orders',
    kot: 'kot',
    'hold-bills': 'hold-bills',
    stock: 'stock',
    operations: 'operations',
    products: 'products',
    customers: 'customers',
    royalty: 'royalty',
    rewards: 'rewards',
    reports: 'reports',
    settings: 'settings',
    staff: 'staff',
  }
  return map[segment]
}

function enforceStaffPermission(req, res, next) {
  const required = getRoutePermission(req.path)
  if (!required) return next()
  const permissions = getEffectivePermissions(req.admin || {})
  if (permissions.includes('*') || permissions.includes(required)) return next()
  return res.status(403).json({ error: 'Your staff login does not have access to this section' })
}

const ADMIN_JWT_SECRETS = [
  process.env.ADMIN_JWT_SECRET,
  JWT_SECRET,
  process.env.JWT_SECRET,
  'chocodor-super-secret-token-key-2026',
  'chocodor_admin_jwt_secret_key_secure_2026',
  'chocodor_super_secret_jwt_key_2026_luxury_indulgence',
].filter(Boolean)

export function verifyAdminToken(token) {
  let lastErr = null
  for (const secret of [...new Set(ADMIN_JWT_SECRETS)]) {
    try {
      return jwt.verify(token, secret)
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr || new Error('Invalid or expired admin session')
}

export function adminAuth(req, res, next) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin authentication required' })
  }

  const token = header.split(' ')[1]
  try {
    const decoded = verifyAdminToken(token)
    if (!decoded.isAdmin) {
      return res.status(403).json({ error: 'Access denied: Admin role required' })
    }
    req.admin = decoded
    next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired admin session' })
  }
}

// Admin Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' })
    }

    const admin = await Admin.findOne({ email: email.trim().toLowerCase() })
    if (!admin || admin.is_active === 0 || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid administrator credentials' })
    }

    const permissions = getEffectivePermissions(admin)

    const signingSecret = process.env.ADMIN_JWT_SECRET || JWT_SECRET

    const token = jwt.sign(
      { id: admin.id, email: admin.email, name: admin.name, role: admin.role, permissions, isAdmin: true },
      signingSecret,
      { expiresIn: '365d' }
    )

    res.json({
      success: true,
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        phone: admin.phone || '',
        permissions,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Admin Session Verification & Profile
router.get('/me', adminAuth, async (req, res) => {
  try {
    const admin = await Admin.findOne({
      $or: [{ id: req.admin.id }, { email: req.admin.email }],
    }).lean()

    if (!admin || admin.is_active === 0) {
      return res.status(401).json({ error: 'Admin account not found or deactivated' })
    }

    const permissions = getEffectivePermissions(admin)

    res.json({
      success: true,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        phone: admin.phone || '',
        permissions,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.get('/staff', adminAuth, superAdminOnly, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10)
    const selectedDate = req.query.date || today
    const [staff, attendance] = await Promise.all([
      Admin.find().sort({ created_at: -1 }).lean(),
      StaffAttendance.find().sort({ date: -1, created_at: -1 }).limit(300).lean(),
    ])
    res.json({
      staff: staff.map((member) => ({
        id: member.id,
        name: member.name,
        email: member.email,
        phone: member.phone || '',
        role: member.role,
        permissions: getEffectivePermissions(member),
        isActive: member.is_active !== 0,
        createdAt: member.created_at,
      })),
      attendance,
      today: selectedDate,
      serverToday: today,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Self attendance status & recent history for any logged-in non-admin staff member
router.get('/staff/me/attendance', adminAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10)
    if (isAdminRole(req.admin?.role)) {
      return res.json({ today, exempt: true, attendance: null, history: [] })
    }
    const [todayRow, history] = await Promise.all([
      StaffAttendance.findOne({ staff_id: req.admin.id, date: today }).lean(),
      StaffAttendance.find({ staff_id: req.admin.id }).sort({ date: -1 }).limit(15).lean(),
    ])
    res.json({ today, exempt: false, attendance: todayRow || null, history })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/staff', adminAuth, superAdminOnly, async (req, res) => {
  try {
    const { name, email, phone = '', password, role = 'BILLING_STAFF', permissions = [] } = req.body
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' })

    const cleanEmail = email.trim().toLowerCase()
    const existing = await Admin.findOne({ email: cleanEmail })
    if (existing) return res.status(400).json({ error: 'Staff email already exists' })

    const now = new Date().toISOString()
    const staff = await Admin.create({
      id: `staff_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: name.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      password_hash: bcrypt.hashSync(password, 10),
      role,
      permissions: role === 'SUPER_ADMIN' ? ['*'] : permissions,
      is_active: 1,
      pin: '1234',
      created_at: now,
      updated_at: now,
    })

    res.status(201).json({
      success: true,
      staff: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        phone: staff.phone,
        role: staff.role,
        permissions: getEffectivePermissions(staff),
        isActive: staff.is_active !== 0,
      },
    })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/staff/:id', adminAuth, superAdminOnly, async (req, res) => {
  try {
    const update = { updated_at: new Date().toISOString() }
    if (req.body.name !== undefined) update.name = req.body.name.trim()
    if (req.body.email !== undefined) update.email = req.body.email.trim().toLowerCase()
    if (req.body.phone !== undefined) update.phone = req.body.phone.trim()
    if (req.body.role !== undefined) update.role = req.body.role
    if (req.body.permissions !== undefined) update.permissions = Array.isArray(req.body.permissions) ? req.body.permissions : []
    if (req.body.isActive !== undefined) update.is_active = req.body.isActive ? 1 : 0
    if (req.body.password) update.password_hash = bcrypt.hashSync(req.body.password, 10)

    if (update.role === 'SUPER_ADMIN') update.permissions = ['*']

    const staff = await Admin.findOneAndUpdate({ id: req.params.id }, update, { returnDocument: 'after' })
    if (!staff) return res.status(404).json({ error: 'Staff not found' })
    res.json({ success: true, staff })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/staff/:id', adminAuth, superAdminOnly, async (req, res) => {
  try {
    if (req.params.id === req.admin.id) return res.status(400).json({ error: 'You cannot delete or deactivate your own login' })
    const existing = await Admin.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Staff not found' })
    if (req.query.permanent === '1' || existing.is_active === 0) {
      await Admin.deleteOne({ id: req.params.id })
      return res.json({ success: true, deleted: true })
    }
    await Admin.updateOne({ id: req.params.id }, { is_active: 0, updated_at: new Date().toISOString() })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/staff/:id/attendance', adminAuth, async (req, res) => {
  try {
    const targetStaffId = req.params.id === 'me' ? req.admin.id : req.params.id
    if (req.admin.role !== 'SUPER_ADMIN' && targetStaffId !== req.admin.id) {
      return res.status(403).json({ error: 'Staff can mark only their own attendance' })
    }

    const staff = await Admin.findOne({ id: targetStaffId }).lean()
    if (!staff) return res.status(404).json({ error: 'Staff not found' })
    if (isAdminRole(staff.role)) {
      return res.status(400).json({ error: 'Attendance is not required for Admin accounts' })
    }

    const { action = 'CHECK_IN', date = new Date().toISOString().slice(0, 10), notes = '', status = 'PRESENT' } = req.body
    const now = new Date().toISOString()
    let row = await StaffAttendance.findOne({ staff_id: staff.id, date })

    if (!row) {
      row = await StaffAttendance.create({
        id: `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        staff_id: staff.id,
        staff_name: staff.name,
        date,
        check_in: action === 'CHECK_IN' ? now : null,
        check_out: action === 'CHECK_OUT' ? now : null,
        status,
        notes: notes.trim(),
        created_by: req.admin.id,
        created_at: now,
        updated_at: now,
      })
    } else {
      const update = { status, notes: notes.trim(), updated_at: now }
      if (action === 'CHECK_IN') update.check_in = row.check_in || now
      if (action === 'CHECK_OUT') update.check_out = now
      await StaffAttendance.updateOne({ id: row.id }, update)
    }

    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.use(adminAuth, enforceStaffPermission)

// Dashboard Stats
router.get('/dashboard', adminAuth, async (req, res) => {
  try {
    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    const today = istNow.toISOString().split('T')[0]
    const isBiller = req.admin?.role === 'BILLING_STAFF'
    const { fromDate, toDate, allTime } = req.query
    const isAllTime = !isBiller && (allTime === '1' || (!fromDate && !toDate))
    const startDate = isBiller ? today : (fromDate || today)
    const endDate = isBiller ? today : (toDate || fromDate || today)
    const dateFilter = isAllTime
      ? null
      : {
          $gte: new Date(`${startDate}T00:00:00.000+05:30`).toISOString(),
          $lte: new Date(`${endDate}T23:59:59.999+05:30`).toISOString(),
        }
    const createdFilter = dateFilter ? { created_at: dateFilter } : {}

    const totalOrders = await Order.countDocuments()
    const todayOrders = await Order.countDocuments(createdFilter)

    const todaySalesAgg = await Order.aggregate([
      { $match: { ...createdFilter, status: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, total: { $sum: '$total_amount' } } },
    ])
    const todaySales = todaySalesAgg.length > 0 ? todaySalesAgg[0].total : 0

    const totalSalesAgg = await Order.aggregate([
      { $match: { status: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, total: { $sum: '$total_amount' } } },
    ])
    const totalSales = totalSalesAgg.length > 0 ? totalSalesAgg[0].total : 0

    const pendingOrders = await Order.countDocuments({ ...createdFilter, status: 'NEW' })
    const processingOrders = await Order.countDocuments({
      ...createdFilter,
      status: { $in: ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'] },
    })
    const completedOrders = await Order.countDocuments({ ...createdFilter, status: 'COMPLETED' })
    const cancelledOrders = await Order.countDocuments({ ...createdFilter, status: 'CANCELLED' })

    const totalMembers = await RoyaltyMember.countDocuments()

    const pointsIssuedAgg = await RoyaltyMember.aggregate([
      { $group: { _id: null, sum: { $sum: '$lifetime_points' } } },
    ])
    const pointsIssued = pointsIssuedAgg.length > 0 ? pointsIssuedAgg[0].sum : 0

    const pointsRedeemedAgg = await RoyaltyMember.aggregate([
      { $group: { _id: null, sum: { $sum: '$points_redeemed' } } },
    ])
    const pointsRedeemed = pointsRedeemedAgg.length > 0 ? pointsRedeemedAgg[0].sum : 0

    const activePointsAgg = await RoyaltyMember.aggregate([
      { $group: { _id: null, sum: { $sum: '$current_points' } } },
    ])
    const activePointsPool = activePointsAgg.length > 0 ? activePointsAgg[0].sum : 0

    const periodOrders = await Order.find({
      ...createdFilter,
      status: { $ne: 'CANCELLED' },
    }).lean()
    const periodOrderIds = periodOrders.map((order) => order.id)
    const periodPointAgg = await OrderItem.aggregate([
      { $match: { order_id: { $in: periodOrderIds } } },
      { $group: { _id: null, points: { $sum: '$total_points' } } },
    ])
    const periodPointsIssued = periodPointAgg.length > 0 ? periodPointAgg[0].points : 0

    const recentOrders = await getLiveOrders(
      isAllTime ? { limit: 8 } : { fromDate: startDate, toDate: endDate, limit: 8 }
    )
    const [materials, stockMovements, operationsExpenses, purchases, wastage, trackableStaff, rawTodayAttendance] = await Promise.all([
      RawMaterial.find({ is_active: 1 }).sort({ name: 1 }).lean(),
      StockMovement.find().sort({ created_at: -1 }).limit(10).lean(),
      Expense.find(isAllTime ? {} : { date: { $gte: startDate, $lte: endDate } }).lean(),
      PurchaseEntry.find(dateFilter ? { purchased_at: dateFilter } : {}).lean(),
      WastageEntry.find(dateFilter ? { wasted_at: dateFilter } : {}).lean(),
      Admin.find({ is_active: { $ne: 0 }, role: { $nin: ['SUPER_ADMIN', 'ADMIN'] } }, { id: 1 }).lean(),
      StaffAttendance.find({ date: today }).lean(),
    ])
    const trackableIds = new Set(trackableStaff.map((s) => s.id))
    const staffCount = trackableStaff.length
    const todayAttendance = rawTodayAttendance.filter((row) => trackableIds.has(row.staff_id))

    const lowStock = materials.filter((m) => Number(m.current_stock || 0) <= Number(m.min_stock || 0))
    const expenseTotal = operationsExpenses.reduce((sum, row) => sum + Number(row.amount || 0), 0)
    const purchaseTotal = purchases.reduce((sum, row) => sum + Number(row.total_cost || 0), 0)
    const wastageCount = wastage.reduce((sum, row) => sum + Number(row.quantity || 0), 0)
    const paymentBreakdown = { CASH: 0, UPI: 0, CARD: 0, SPLIT: 0, HOLD: 0 }
    let paidRevenue = 0
    let holdRevenue = 0
    for (const order of periodOrders) {
      const amt = Number(order.total_amount || 0)
      if (order.payment_status === 'PENDING') {
        paymentBreakdown.HOLD += amt
        holdRevenue += amt
        continue
      }
      paidRevenue += amt
      if (order.payment_method === 'SPLIT' && Array.isArray(order.payment_breakdown)) {
        paymentBreakdown.SPLIT += amt
        for (const part of order.payment_breakdown) {
          const method = part.method
          if (paymentBreakdown[method] !== undefined) paymentBreakdown[method] += Number(part.amount || 0)
        }
      } else if (paymentBreakdown[order.payment_method] !== undefined) {
        paymentBreakdown[order.payment_method] += amt
      }
    }

    const makingCostTotal = periodOrders.reduce((sum, o) => sum + Number(o.making_cost_total || 0), 0)
    const parcelCostTotal = periodOrders.reduce((sum, o) => sum + Number(o.parcel_cost_total || 0), 0)
    const grossProfit = todaySales - makingCostTotal - parcelCostTotal

    res.json({
      todayOrders,
      todaySales,
      paidRevenue,
      holdRevenue,
      totalOrders,
      totalSales,
      pendingOrders,
      processingOrders,
      completedOrders,
      cancelledOrders,
      totalMembers,
      pointsIssued,
      periodPointsIssued,
      pointsRedeemed,
      activePointsPool,
      paymentBreakdown,
      recentOrders,
      stockSummary: {
        materialsCount: materials.length,
        lowStockCount: lowStock.length,
        lowStock: lowStock.slice(0, 8),
        recentMovements: stockMovements,
      },
      operationsSummary: {
        expenses: expenseTotal,
        purchases: purchaseTotal,
        makingCost: makingCostTotal,
        parcelCost: parcelCostTotal,
        grossProfit,
        wastageQuantity: wastageCount,
        estimatedProfit: grossProfit - expenseTotal - purchaseTotal,
      },
      staffSummary: {
        activeStaff: staffCount,
        presentToday: todayAttendance.filter((row) => row.check_in).length,
        attendance: todayAttendance.slice(0, 8),
      },
      filter: {
        fromDate: isAllTime ? '' : startDate,
        toDate: isAllTime ? '' : endDate,
        isToday: !isAllTime && startDate === today && endDate === today,
        isAllTime,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Lightweight Nav Badge Counts + Held Bills Chips + Ready KOT Alerts
router.get('/nav-badges', adminAuth, async (req, res) => {
  try {
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString()
    const [onlineOrders, heldBillsDocs, kotUnbilledDocs, activeKots, readyOrRecentKots] = await Promise.all([
      Order.countDocuments({ order_source: 'ONLINE', status: { $in: ['NEW', 'CONFIRMED'] } }),
      Order.find(
        {
          order_source: 'OFFLINE',
          payment_status: 'PENDING',
          status: { $ne: 'CANCELLED' },
        },
        { id: 1, order_number: 1, total_amount: 1, customer_name: 1, table_or_token_no: 1 }
      )
        .sort({ created_at: -1 })
        .limit(30)
        .lean(),
      Order.find(
        {
          payment_status: 'PENDING',
          status: { $in: ['PREPARING', 'READY', 'COMPLETED'] },
        },
        { id: 1, order_number: 1, order_source: 1, status: 1, order_type: 1, total_amount: 1, customer_name: 1, customer_mobile: 1, table_or_token_no: 1, created_at: 1, updated_at: 1 }
      )
        .sort({ updated_at: -1 })
        .limit(40)
        .lean(),
      KOT.countDocuments({ status: { $nin: ['COMPLETED', 'CANCELLED'] } }),
      KOT.find(
        {
          $or: [
            { status: 'READY' },
            { status: 'COMPLETED', updated_at: { $gte: fifteenMinsAgo } },
          ],
        },
        { id: 1, kot_number: 1, order_id: 1, order_number: 1, status: 1, customer_name: 1, table_or_token_no: 1, order_type: 1, updated_at: 1 }
      )
        .sort({ updated_at: -1 })
        .limit(10)
        .lean(),
    ])

    // Filter completed KOTs to only unpaid/active ones or READY ones
    const readyOrderIds = readyOrRecentKots.map((k) => k.order_id)
    const pendingReadyOrders = readyOrderIds.length
      ? await Order.find({ id: { $in: readyOrderIds }, status: { $ne: 'CANCELLED' } }, { id: 1, payment_status: 1, table_or_token_no: 1 }).lean()
      : []
    const orderInfoMap = Object.fromEntries(pendingReadyOrders.map((o) => [o.id, o]))
    const pendingSet = new Set(pendingReadyOrders.filter((o) => o.payment_status === 'PENDING').map((o) => o.id))
    const readyKotsList = readyOrRecentKots
      .filter((k) => k.status === 'READY' || pendingSet.has(k.order_id))
      .map((k) => ({
        ...k,
        table_or_token_no: k.table_or_token_no || orderInfoMap[k.order_id]?.table_or_token_no || '',
      }))

    const kotUnbilledIds = kotUnbilledDocs.map((o) => o.id)
    const [unbilledItems, unbilledKots] = kotUnbilledIds.length
      ? await Promise.all([
          OrderItem.find({ order_id: { $in: kotUnbilledIds } }, { order_id: 1, product_name_snapshot: 1, quantity: 1, total_price: 1 }).lean(),
          KOT.find({ order_id: { $in: kotUnbilledIds } }, { order_id: 1, kot_number: 1, status: 1 }).lean(),
        ])
      : [[], []]
    const unbilledItemsMap = {}
    for (const it of unbilledItems) {
      if (!unbilledItemsMap[it.order_id]) unbilledItemsMap[it.order_id] = []
      unbilledItemsMap[it.order_id].push(it)
    }
    const unbilledKotMap = Object.fromEntries(unbilledKots.map((k) => [k.order_id, k]))
    const kotUnbilledList = kotUnbilledDocs.map((ord) => ({
      ...ord,
      kot_number: unbilledKotMap[ord.id]?.kot_number || '',
      kot_status: unbilledKotMap[ord.id]?.status || ord.status,
      items: unbilledItemsMap[ord.id] || [],
    }))

    res.json({
      onlineOrders,
      holdBills: heldBillsDocs.length,
      activeKots,
      heldBillsList: heldBillsDocs,
      kotUnbilledList,
      readyKotsList,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Orders List with polling support
router.get('/orders', adminAuth, async (req, res) => {
  try {
    const { since, status, source, search, fromDate, toDate, limit = 100 } = req.query
    const isBiller = req.admin?.role === 'BILLING_STAFF'
    const istToday = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0]
    const orders = await getLiveOrders({
      since,
      status,
      source,
      search,
      fromDate: isBiller ? istToday : fromDate,
      toDate: isBiller ? istToday : toDate,
      limit: parseInt(limit, 10),
    })
    res.json({ orders, timestamp: new Date().toISOString() })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Single Order Detail
router.get('/orders/:id', adminAuth, async (req, res) => {
  try {
    const order = await getOrderById(req.params.id)
    if (!order) return res.status(404).json({ error: 'Order not found' })
    res.json({ order })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Update Order Status (Credits points on COMPLETED)
router.patch('/orders/:id/status', adminAuth, async (req, res) => {
  try {
    const { status, notes = '', rejectionReason = '' } = req.body
    if (!status) return res.status(400).json({ error: 'Status is required' })

    const updated = await updateOrderStatus(
      req.params.id,
      status,
      req.admin.id,
      String(rejectionReason || notes || '').trim()
    )
    res.json({ success: true, order: updated })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Held POS Bills: unpaid walk-in/takeaway/dine-in bills sent to KOT
router.get('/hold-bills', adminAuth, async (req, res) => {
  try {
    const orders = await Order.find({
      order_source: 'OFFLINE',
      payment_status: 'PENDING',
      status: { $ne: 'CANCELLED' },
    })
      .sort({ created_at: -1 })
      .lean()

    const orderIds = orders.map((o) => o.id)
    const allItems = await OrderItem.find({ order_id: { $in: orderIds } }).lean()
    const allKots = await KOT.find({ order_id: { $in: orderIds } }).lean()

    const itemsMap = {}
    for (const item of allItems) {
      if (!itemsMap[item.order_id]) itemsMap[item.order_id] = []
      itemsMap[item.order_id].push(item)
    }

    const kotMap = {}
    for (const kot of allKots) kotMap[kot.order_id] = kot

    res.json({
      bills: orders.map((order) => ({
        ...order,
        items: itemsMap[order.id] || [],
        kot: kotMap[order.id] || null,
      })),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.patch('/orders/:id/settle-payment', adminAuth, async (req, res) => {
  try {
    const { paymentMethod = 'CASH', paymentBreakdown = [] } = req.body
    const order = await settleOrderPayment(req.params.id, paymentMethod, req.admin.id, paymentBreakdown)
    res.json({ success: true, order, invoice: order.invoice })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Stock Management: raw materials, category/product recipes, and movement ledger
router.get('/stock', adminAuth, async (req, res) => {
  try {
    const [categories, products, materials, categoryMaterials, movements] = await Promise.all([
      Category.find().sort({ sort_order: 1 }).lean(),
      Product.find().sort({ name: 1 }).lean(),
      RawMaterial.find({ is_active: 1 }).sort({ name: 1 }).lean(),
      CategoryMaterial.find().lean(),
      StockMovement.find().sort({ created_at: -1 }).limit(80).lean(),
    ])

    const materialMap = {}
    for (const material of materials) materialMap[material.id] = material
    const categoryMap = {}
    for (const category of categories) categoryMap[category.id] = category
    const productMap = {}
    for (const product of products) productMap[product.id] = product

    res.json({
      categories,
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        categoryId: p.category_id,
        categoryName: categoryMap[p.category_id]?.name || '',
        price: p.price,
        isAvailable: p.is_available,
      })),
      materials,
      categoryMaterials: categoryMaterials.map((row) => ({
        ...row,
        material: materialMap[row.material_id] || null,
        category: row.category_id ? categoryMap[row.category_id] || null : null,
        product: row.product_id ? productMap[row.product_id] || null : null,
      })),
      movements: movements.map((row) => ({
        ...row,
        material: materialMap[row.material_id] || null,
      })),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/stock/materials', adminAuth, async (req, res) => {
  try {
    const { name, unit = 'pcs', currentStock = 0, minStock = 0, supplier = '' } = req.body
    if (!name || !name.trim()) return res.status(400).json({ error: 'Material name is required' })

    const now = new Date().toISOString()
    const material = await RawMaterial.create({
      id: `mat_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: name.trim(),
      unit: unit.trim() || 'pcs',
      current_stock: Number(currentStock || 0),
      min_stock: Number(minStock || 0),
      supplier: supplier.trim(),
      is_active: 1,
      created_at: now,
      updated_at: now,
    })

    if (Number(currentStock || 0) !== 0) {
      await StockMovement.create({
        id: `stk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        material_id: material.id,
        type: 'IN',
        quantity: Number(currentStock || 0),
        balance_after: Number(currentStock || 0),
        reason: 'Opening stock',
        created_by: req.admin.id,
        created_at: now,
      })
    }

    res.status(201).json({ success: true, material })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/stock/materials/:id', adminAuth, async (req, res) => {
  try {
    const update = {}
    if (req.body.name !== undefined) update.name = req.body.name.trim()
    if (req.body.unit !== undefined) update.unit = req.body.unit.trim() || 'pcs'
    if (req.body.minStock !== undefined) update.min_stock = Number(req.body.minStock || 0)
    if (req.body.supplier !== undefined) update.supplier = req.body.supplier.trim()
    if (req.body.isActive !== undefined) update.is_active = req.body.isActive ? 1 : 0
    update.updated_at = new Date().toISOString()

    const material = await RawMaterial.findOneAndUpdate({ id: req.params.id }, update, { returnDocument: 'after' })
    if (!material) return res.status(404).json({ error: 'Material not found' })
    res.json({ success: true, material })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/stock/materials/:id', adminAuth, async (req, res) => {
  try {
    const now = new Date().toISOString()
    const material = await RawMaterial.findOneAndUpdate(
      { id: req.params.id },
      { is_active: 0, updated_at: now },
      { returnDocument: 'after' }
    )
    if (!material) return res.status(404).json({ error: 'Material not found' })

    await CategoryMaterial.deleteMany({ material_id: req.params.id })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/stock/materials/:id/adjust', adminAuth, async (req, res) => {
  try {
    const { quantity, type = 'IN', reason = '' } = req.body
    const material = await RawMaterial.findOne({ id: req.params.id })
    if (!material) return res.status(404).json({ error: 'Material not found' })

    const qty = Math.abs(Number(quantity || 0))
    if (qty <= 0) return res.status(400).json({ error: 'Quantity must be greater than 0' })

    const movementType = ['IN', 'OUT', 'ADJUSTMENT'].includes(type) ? type : 'IN'
    const signedQty = movementType === 'IN' ? qty : -qty
    const balanceAfter = Number(material.current_stock || 0) + signedQty
    const now = new Date().toISOString()

    await RawMaterial.updateOne({ id: material.id }, { current_stock: balanceAfter, updated_at: now })
    await StockMovement.create({
      id: `stk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      material_id: material.id,
      type: movementType,
      quantity: signedQty,
      balance_after: balanceAfter,
      reason: reason.trim() || (movementType === 'IN' ? 'Stock added' : 'Stock adjusted'),
      created_by: req.admin.id,
      created_at: now,
    })

    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.post('/stock/category-materials', adminAuth, async (req, res) => {
  try {
    const { categoryId, categoryIds, productId, productIds, materialId, quantityPerItem } = req.body
    if (!materialId) return res.status(400).json({ error: 'Material is required' })
    const qty = Number(quantityPerItem || 0)
    if (qty <= 0) return res.status(400).json({ error: 'Quantity per item must be greater than 0' })

    const targetCategoryIds = Array.isArray(categoryIds) && categoryIds.length > 0
      ? categoryIds.filter(Boolean)
      : (categoryId ? [categoryId] : [])

    const targetProductIds = Array.isArray(productIds) && productIds.length > 0
      ? productIds.filter(Boolean)
      : (productId ? [productId] : [])

    if (targetCategoryIds.length === 0 && targetProductIds.length === 0) {
      return res.status(400).json({ error: 'Please select at least one category or product' })
    }

    const now = new Date().toISOString()
    const saved = []

    for (const catId of targetCategoryIds) {
      const existing = await CategoryMaterial.findOne({ category_id: catId, material_id: materialId })
      if (existing) {
        await CategoryMaterial.updateOne({ id: existing.id }, { quantity_per_item: qty })
        saved.push(existing.id)
      } else {
        const id = `cm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
        await CategoryMaterial.create({
          id,
          category_id: catId,
          product_id: null,
          material_id: materialId,
          quantity_per_item: qty,
          created_at: now,
        })
        saved.push(id)
      }
    }

    for (const prodId of targetProductIds) {
      const existing = await CategoryMaterial.findOne({ product_id: prodId, material_id: materialId })
      if (existing) {
        await CategoryMaterial.updateOne({ id: existing.id }, { quantity_per_item: qty })
        saved.push(existing.id)
      } else {
        const id = `cm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
        await CategoryMaterial.create({
          id,
          category_id: null,
          product_id: prodId,
          material_id: materialId,
          quantity_per_item: qty,
          created_at: now,
        })
        saved.push(id)
      }
    }

    res.status(201).json({ success: true, count: saved.length })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/stock/category-materials/:id', adminAuth, async (req, res) => {
  try {
    const deleted = await CategoryMaterial.deleteOne({ id: req.params.id })
    if (deleted.deletedCount === 0) return res.status(404).json({ error: 'Category material mapping not found' })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Operations: tables, purchases, wastage, expenses, cashier shifts, feedback, profit
router.get('/operations', adminAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10)
    const [tables, expenses, purchases, wastage, shifts, feedback, materials, orders, orderItems] = await Promise.all([
      DiningTable.find({ is_active: 1 }).sort({ name: 1 }).lean(),
      Expense.find().sort({ created_at: -1 }).limit(40).lean(),
      PurchaseEntry.find().sort({ purchased_at: -1 }).limit(40).lean(),
      WastageEntry.find().sort({ wasted_at: -1 }).limit(40).lean(),
      CashierShift.find().sort({ opened_at: -1 }).limit(20).lean(),
      CustomerFeedback.find().sort({ created_at: -1 }).limit(30).lean(),
      RawMaterial.find({ is_active: 1 }).sort({ name: 1 }).lean(),
      Order.find({ created_at: { $regex: `^${today}` }, status: { $ne: 'CANCELLED' } }).lean(),
      OrderItem.find().lean(),
    ])

    const materialMap = {}
    for (const material of materials) materialMap[material.id] = material
    const todayOrderIds = new Set(orders.map((order) => order.id))
    const revenue = orders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0)
    const makingCostTotal = orders.reduce((sum, order) => sum + Number(order.making_cost_total || 0), 0)
    const parcelCostTotal = orders.reduce((sum, order) => sum + Number(order.parcel_cost_total || 0), 0)
    const grossProfit = revenue - makingCostTotal - parcelCostTotal
    const todayExpenses = expenses
      .filter((expense) => String(expense.date || '').startsWith(today))
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
    const todayPurchases = purchases
      .filter((entry) => String(entry.purchased_at || '').startsWith(today))
      .reduce((sum, entry) => sum + Number(entry.total_cost || 0), 0)
    const unitsSold = orderItems
      .filter((item) => todayOrderIds.has(item.order_id))
      .reduce((sum, item) => sum + Number(item.quantity || 0), 0)

    res.json({
      tables,
      expenses,
      purchases: purchases.map((entry) => ({ ...entry, material: materialMap[entry.material_id] || null })),
      wastage: wastage.map((entry) => ({ ...entry, material: materialMap[entry.material_id] || null })),
      shifts,
      feedback,
      materials,
      profit: {
        date: today,
        revenue,
        makingCost: makingCostTotal,
        parcelCost: parcelCostTotal,
        grossProfit,
        expenses: todayExpenses,
        purchases: todayPurchases,
        estimatedProfit: grossProfit - todayExpenses - todayPurchases,
        unitsSold,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/operations/tables', adminAuth, async (req, res) => {
  try {
    const { name, capacity = 2, notes = '' } = req.body
    if (!name || !name.trim()) return res.status(400).json({ error: 'Table name is required' })
    const now = new Date().toISOString()
    const table = await DiningTable.create({
      id: `tbl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: name.trim(),
      capacity: Number(capacity || 2),
      notes: notes.trim(),
      created_at: now,
      updated_at: now,
    })
    res.status(201).json({ success: true, table })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/operations/tables/:id', adminAuth, async (req, res) => {
  try {
    const update = { updated_at: new Date().toISOString() }
    if (req.body.name !== undefined) update.name = req.body.name.trim()
    if (req.body.capacity !== undefined) update.capacity = Number(req.body.capacity || 2)
    if (req.body.status !== undefined) update.status = req.body.status
    if (req.body.activeOrderId !== undefined) update.active_order_id = req.body.activeOrderId || null
    if (req.body.notes !== undefined) update.notes = req.body.notes.trim()
    const table = await DiningTable.findOneAndUpdate({ id: req.params.id }, update, { returnDocument: 'after' })
    if (!table) return res.status(404).json({ error: 'Table not found' })
    res.json({ success: true, table })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/tables/:id', adminAuth, async (req, res) => {
  try {
    const table = await DiningTable.findOneAndUpdate({ id: req.params.id }, { is_active: 0, updated_at: new Date().toISOString() })
    if (!table) return res.status(404).json({ error: 'Table not found' })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/operations/expenses', adminAuth, async (req, res) => {
  try {
    const { date = new Date().toISOString().slice(0, 10), category, amount, paidBy = 'CASH', notes = '' } = req.body
    if (!category || !amount) return res.status(400).json({ error: 'Category and amount are required' })
    const expense = await Expense.create({
      id: `exp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      date,
      category: category.trim(),
      amount: Number(amount || 0),
      paid_by: paidBy,
      notes: notes.trim(),
      created_by: req.admin.id,
    })
    res.status(201).json({ success: true, expense })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.post('/operations/purchases', adminAuth, async (req, res) => {
  try {
    const { materialId, vendor = '', invoiceNo = '', quantity, unitCost = 0 } = req.body
    const material = await RawMaterial.findOne({ id: materialId })
    if (!material) return res.status(404).json({ error: 'Material not found' })
    const qty = Number(quantity || 0)
    if (qty <= 0) return res.status(400).json({ error: 'Purchase quantity must be greater than 0' })
    const now = new Date().toISOString()
    const balanceAfter = Number(material.current_stock || 0) + qty
    const totalCost = qty * Number(unitCost || 0)
    const purchase = await PurchaseEntry.create({
      id: `pur_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      material_id: materialId,
      vendor: vendor.trim(),
      invoice_no: invoiceNo.trim(),
      quantity: qty,
      unit_cost: Number(unitCost || 0),
      total_cost: totalCost,
      purchased_at: now,
      created_by: req.admin.id,
    })
    await RawMaterial.updateOne({ id: materialId }, { current_stock: balanceAfter, updated_at: now })
    await StockMovement.create({
      id: `stk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      material_id: materialId,
      type: 'IN',
      quantity: qty,
      balance_after: balanceAfter,
      reason: `Purchase entry${invoiceNo ? ` ${invoiceNo}` : ''}`,
      created_by: req.admin.id,
      created_at: now,
    })
    res.status(201).json({ success: true, purchase })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.post('/operations/wastage', adminAuth, async (req, res) => {
  try {
    const { materialId, quantity, reason = '' } = req.body
    const material = await RawMaterial.findOne({ id: materialId })
    if (!material) return res.status(404).json({ error: 'Material not found' })
    const qty = Number(quantity || 0)
    if (qty <= 0) return res.status(400).json({ error: 'Wastage quantity must be greater than 0' })
    const now = new Date().toISOString()
    const balanceAfter = Number(material.current_stock || 0) - qty
    const entry = await WastageEntry.create({
      id: `wst_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      material_id: materialId,
      quantity: qty,
      reason: reason.trim(),
      wasted_at: now,
      created_by: req.admin.id,
    })
    await RawMaterial.updateOne({ id: materialId }, { current_stock: balanceAfter, updated_at: now })
    await StockMovement.create({
      id: `stk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      material_id: materialId,
      type: 'OUT',
      quantity: -qty,
      balance_after: balanceAfter,
      reason: `Wastage: ${reason || 'No reason'}`,
      created_by: req.admin.id,
      created_at: now,
    })
    res.status(201).json({ success: true, entry })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// ─── Operations Edit & Delete Routes (Expenses, Purchases, Wastage, Shifts, Feedback) ───
router.put('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const { date, category, amount, paidBy = 'CASH', notes = '' } = req.body
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.updateOne(
      { id: existing.id },
      {
        date: date || existing.date,
        category: String(category || existing.category).trim(),
        amount: Number(amount ?? existing.amount),
        paid_by: paidBy || existing.paid_by,
        notes: String(notes || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, vendor = '', invoiceNo = '', quantity, unitCost = 0 } = req.body
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Purchase quantity must be greater than 0' })
    const nextUnitCost = Number(unitCost ?? existing.unit_cost)
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    // Adjust material stock for quantity / material changes
    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: nextQty }, updated_at: now })
    }

    await PurchaseEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        vendor: String(vendor || '').trim(),
        invoice_no: String(invoiceNo || '').trim(),
        quantity: nextQty,
        unit_cost: nextUnitCost,
        total_cost: nextQty * nextUnitCost,
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await PurchaseEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, quantity, reason = '' } = req.body
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Wastage quantity must be greater than 0' })
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -nextQty }, updated_at: now })
    }

    await WastageEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        quantity: nextQty,
        reason: String(reason || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await WastageEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const { staffName, openingCash = 0 } = req.body
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.updateOne(
      { id: existing.id },
      {
        staff_name: String(staffName || existing.staff_name).trim(),
        opening_cash: Number(openingCash ?? existing.opening_cash),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const { customerName = 'Guest', mobile = '', rating, feedback = '' } = req.body
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.updateOne(
      { id: existing.id },
      {
        customer_name: String(customerName || 'Guest').trim(),
        mobile: String(mobile || '').trim(),
        rating: Number(rating ?? existing.rating),
        feedback: String(feedback || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.post('/operations/shifts', adminAuth, async (req, res) => {
  try {
    const { staffName, openingCash = 0 } = req.body
    if (!staffName || !staffName.trim()) return res.status(400).json({ error: 'Staff name is required' })
    const shift = await CashierShift.create({
      id: `shf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      staff_name: staffName.trim(),
      opening_cash: Number(openingCash || 0),
      created_by: req.admin.id,
    })
    res.status(201).json({ success: true, shift })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/operations/shifts/:id/close', adminAuth, async (req, res) => {
  try {
    const { cashSales = 0, upiSales = 0, cardSales = 0, expenses = 0, closingCash = 0 } = req.body
    const shift = await CashierShift.findOne({ id: req.params.id })
    if (!shift) return res.status(404).json({ error: 'Shift not found' })
    const difference = Number(closingCash || 0) - (Number(shift.opening_cash || 0) + Number(cashSales || 0) - Number(expenses || 0))
    await CashierShift.updateOne({ id: shift.id }, {
      cash_sales: Number(cashSales || 0),
      upi_sales: Number(upiSales || 0),
      card_sales: Number(cardSales || 0),
      expenses: Number(expenses || 0),
      closing_cash: Number(closingCash || 0),
      difference,
      status: 'CLOSED',
      closed_at: new Date().toISOString(),
    })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.post('/operations/feedback', adminAuth, async (req, res) => {
  try {
    const { orderId = null, customerName = 'Guest', mobile = '', rating, feedback = '' } = req.body
    if (!rating) return res.status(400).json({ error: 'Rating is required' })
    const entry = await CustomerFeedback.create({
      id: `fb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      order_id: orderId || null,
      customer_name: customerName.trim() || 'Guest',
      mobile: mobile.trim(),
      rating: Number(rating || 0),
      feedback: feedback.trim(),
    })
    res.status(201).json({ success: true, entry })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// ─── Operations Edit & Delete Routes (Expenses, Purchases, Wastage, Shifts, Feedback) ───
router.put('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const { date, category, amount, paidBy = 'CASH', notes = '' } = req.body
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.updateOne(
      { id: existing.id },
      {
        date: date || existing.date,
        category: String(category || existing.category).trim(),
        amount: Number(amount ?? existing.amount),
        paid_by: paidBy || existing.paid_by,
        notes: String(notes || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, vendor = '', invoiceNo = '', quantity, unitCost = 0 } = req.body
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Purchase quantity must be greater than 0' })
    const nextUnitCost = Number(unitCost ?? existing.unit_cost)
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    // Adjust material stock for quantity / material changes
    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: nextQty }, updated_at: now })
    }

    await PurchaseEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        vendor: String(vendor || '').trim(),
        invoice_no: String(invoiceNo || '').trim(),
        quantity: nextQty,
        unit_cost: nextUnitCost,
        total_cost: nextQty * nextUnitCost,
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await PurchaseEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, quantity, reason = '' } = req.body
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Wastage quantity must be greater than 0' })
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -nextQty }, updated_at: now })
    }

    await WastageEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        quantity: nextQty,
        reason: String(reason || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await WastageEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const { staffName, openingCash = 0 } = req.body
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.updateOne(
      { id: existing.id },
      {
        staff_name: String(staffName || existing.staff_name).trim(),
        opening_cash: Number(openingCash ?? existing.opening_cash),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const { customerName = 'Guest', mobile = '', rating, feedback = '' } = req.body
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.updateOne(
      { id: existing.id },
      {
        customer_name: String(customerName || 'Guest').trim(),
        mobile: String(mobile || '').trim(),
        rating: Number(rating ?? existing.rating),
        feedback: String(feedback || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// ─── Operations Edit & Delete Routes (Expenses, Purchases, Wastage, Shifts, Feedback) ───
router.put('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const { date, category, amount, paidBy = 'CASH', notes = '' } = req.body
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.updateOne(
      { id: existing.id },
      {
        date: date || existing.date,
        category: String(category || existing.category).trim(),
        amount: Number(amount ?? existing.amount),
        paid_by: paidBy || existing.paid_by,
        notes: String(notes || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/expenses/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Expense.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Expense not found' })
    await Expense.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, vendor = '', invoiceNo = '', quantity, unitCost = 0 } = req.body
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Purchase quantity must be greater than 0' })
    const nextUnitCost = Number(unitCost ?? existing.unit_cost)
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    // Adjust material stock for quantity / material changes
    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: nextQty }, updated_at: now })
    }

    await PurchaseEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        vendor: String(vendor || '').trim(),
        invoice_no: String(invoiceNo || '').trim(),
        quantity: nextQty,
        unit_cost: nextUnitCost,
        total_cost: nextQty * nextUnitCost,
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/purchases/:id', adminAuth, async (req, res) => {
  try {
    const existing = await PurchaseEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Purchase entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: -Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await PurchaseEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const { materialId, quantity, reason = '' } = req.body
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })

    const nextQty = Number(quantity ?? existing.quantity)
    if (nextQty <= 0) return res.status(400).json({ error: 'Wastage quantity must be greater than 0' })
    const nextMaterialId = materialId || existing.material_id
    const now = new Date().toISOString()

    if (nextMaterialId === existing.material_id) {
      const diff = nextQty - Number(existing.quantity || 0)
      if (diff !== 0) {
        await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -diff }, updated_at: now })
      }
    } else {
      await RawMaterial.updateOne({ id: existing.material_id }, { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now })
      await RawMaterial.updateOne({ id: nextMaterialId }, { $inc: { current_stock: -nextQty }, updated_at: now })
    }

    await WastageEntry.updateOne(
      { id: existing.id },
      {
        material_id: nextMaterialId,
        quantity: nextQty,
        reason: String(reason || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/wastage/:id', adminAuth, async (req, res) => {
  try {
    const existing = await WastageEntry.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Wastage entry not found' })
    const now = new Date().toISOString()
    if (existing.material_id && Number(existing.quantity || 0) > 0) {
      await RawMaterial.updateOne(
        { id: existing.material_id },
        { $inc: { current_stock: Number(existing.quantity || 0) }, updated_at: now }
      )
    }
    await WastageEntry.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const { staffName, openingCash = 0 } = req.body
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.updateOne(
      { id: existing.id },
      {
        staff_name: String(staffName || existing.staff_name).trim(),
        opening_cash: Number(openingCash ?? existing.opening_cash),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/shifts/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CashierShift.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Shift not found' })
    await CashierShift.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.put('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const { customerName = 'Guest', mobile = '', rating, feedback = '' } = req.body
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.updateOne(
      { id: existing.id },
      {
        customer_name: String(customerName || 'Guest').trim(),
        mobile: String(mobile || '').trim(),
        rating: Number(rating ?? existing.rating),
        feedback: String(feedback || '').trim(),
      }
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/operations/feedback/:id', adminAuth, async (req, res) => {
  try {
    const existing = await CustomerFeedback.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Feedback not found' })
    await CustomerFeedback.deleteOne({ id: existing.id })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

async function syncProductMaterials(productId, makingMaterials, packingMaterials) {
  if (makingMaterials === undefined && packingMaterials === undefined) return
  await CategoryMaterial.deleteMany({ product_id: productId })
  const now = new Date().toISOString()
  const docs = []

  for (const row of makingMaterials || []) {
    if (!row.materialId || !(Number(row.quantity) > 0)) continue
    docs.push({
      id: `cm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      category_id: null,
      product_id: productId,
      material_id: row.materialId,
      usage_type: 'MAKING',
      quantity_per_item: Number(row.quantity),
      created_at: now,
    })
  }
  for (const row of packingMaterials || []) {
    if (!row.materialId || !(Number(row.quantity) > 0)) continue
    docs.push({
      id: `cm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      category_id: null,
      product_id: productId,
      material_id: row.materialId,
      usage_type: 'PACKING',
      quantity_per_item: Number(row.quantity),
      created_at: now,
    })
  }

  if (docs.length > 0) {
    await CategoryMaterial.insertMany(docs)
  }
}

// Create & Delete Categories
router.post('/categories', adminAuth, async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim()
    if (!rawName) return res.status(400).json({ error: 'Category name is required' })

    const baseSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`

    let slug = baseSlug
    let suffix = 1
    while (await Category.findOne({ slug }).lean()) {
      slug = `${baseSlug}-${suffix++}`
    }

    const lastCat = await Category.findOne().sort({ sort_order: -1 }).lean()
    const nextOrder = Number(lastCat?.sort_order || 0) + 1

    const category = await Category.create({
      id: `cat_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      slug,
      name: rawName,
      color: String(req.body?.color || '#FFE8D6').trim(),
      sort_order: nextOrder,
      is_active: 1,
    })

    res.status(201).json({
      success: true,
      category: {
        id: category.id,
        slug: category.slug,
        name: category.name,
        color: category.color,
        sortOrder: category.sort_order,
        isActive: true,
      },
    })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/categories/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Category.findOne({ id: req.params.id }).lean()
    if (!existing) return res.status(404).json({ error: 'Category not found' })

    const rawName = String(req.body?.name ?? existing.name).trim()
    if (!rawName) return res.status(400).json({ error: 'Category name is required' })

    let nextSlug = existing.slug
    if (rawName.toLowerCase() !== String(existing.name || '').toLowerCase()) {
      const baseSlug = rawName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`
      nextSlug = baseSlug
      let suffix = 1
      while (await Category.findOne({ slug: nextSlug, id: { $ne: existing.id } }).lean()) {
        nextSlug = `${baseSlug}-${suffix++}`
      }
    }

    const nextColor = req.body?.color ? String(req.body.color).trim() : existing.color
    await Category.updateOne(
      { id: existing.id },
      { name: rawName, slug: nextSlug, color: nextColor }
    )

    res.json({
      success: true,
      category: {
        id: existing.id,
        slug: nextSlug,
        name: rawName,
        color: nextColor,
        sortOrder: existing.sort_order ?? 0,
        isActive: existing.is_active === 1,
      },
    })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.delete('/categories/:id', adminAuth, async (req, res) => {
  try {
    const cat = await Category.findOne({ id: req.params.id }).lean()
    if (!cat) return res.status(404).json({ error: 'Category not found' })
    const usedCount = await Product.countDocuments({ category_id: cat.id })
    let fallbackCat = null
    if (usedCount > 0) {
      fallbackCat = await Category.findOne({ id: { $ne: cat.id }, is_active: 1 }).sort({ sort_order: 1 }).lean()
      await Product.updateMany(
        { category_id: cat.id },
        { category_id: fallbackCat ? fallbackCat.id : 'uncategorized' }
      )
    }
    await Category.deleteOne({ id: cat.id })
    res.json({
      success: true,
      reassignedCount: usedCount,
      fallbackCategoryName: fallbackCat?.name || null,
    })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Reorder Categories (1, 2, 3...)
router.put('/categories/reorder', adminAuth, async (req, res) => {
  try {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : []
    await Promise.all(
      orderedIds.map((id, idx) =>
        Category.updateOne({ id }, { sort_order: idx + 1 })
      )
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/categories/:id/order', adminAuth, async (req, res) => {
  try {
    const sortOrder = Math.max(0, Number(req.body?.sortOrder ?? 0))
    await Category.updateOne({ id: req.params.id }, { sort_order: sortOrder })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Reorder Products (1, 2, 3...)
router.put('/products/reorder', adminAuth, async (req, res) => {
  try {
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : []
    await Promise.all(
      orderedIds.map((id, idx) =>
        Product.updateOne({ id }, { sort_order: idx + 1 })
      )
    )
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/products/:id/order', adminAuth, async (req, res) => {
  try {
    const sortOrder = Math.max(0, Number(req.body?.sortOrder ?? 0))
    await Product.updateOne({ id: req.params.id }, { sort_order: sortOrder })
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Manage Products
router.get('/products', adminAuth, async (req, res) => {
  try {
    const [categories, products, productRecipes] = await Promise.all([
      Category.find().sort({ sort_order: 1, name: 1 }).lean(),
      Product.find().sort({ sort_order: 1, name: 1 }).lean(),
      CategoryMaterial.find({ product_id: { $ne: null } }).lean(),
    ])
    const catMap = {}
    for (const c of categories) {
      catMap[c.id] = c.name
    }

    const recipeByProduct = {}
    for (const r of productRecipes) {
      if (!recipeByProduct[r.product_id]) recipeByProduct[r.product_id] = { making: [], packing: [] }
      const entry = { materialId: r.material_id, quantity: r.quantity_per_item }
      if (r.usage_type === 'PACKING') recipeByProduct[r.product_id].packing.push(entry)
      else recipeByProduct[r.product_id].making.push(entry)
    }

    res.json({
      categories: categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        color: c.color,
        sortOrder: c.sort_order ?? 0,
        isActive: c.is_active === 1,
      })),
      products: products.map((p) => ({
        id: p.id,
        categoryId: p.category_id,
        category: catMap[p.category_id] || 'Desserts',
        name: p.name,
        price: p.price,
        makingCost: p.making_cost || 0,
        parcelCost: p.parcel_cost || 0,
        takeawayExtraCost: p.takeaway_extra_cost || 0,
        makingMaterials: recipeByProduct[p.id]?.making || [],
        packingMaterials: recipeByProduct[p.id]?.packing || [],
        royaltyPoints: p.royalty_points,
        description: p.description,
        badge: p.badge,
        image: p.image,
        ingredients: p.ingredients || '',
        dietaryInfo: p.dietary_info || '100% Vegetarian, Eggless',
        servingSuggestion: p.serving_suggestion || '',
        preparationTime: p.preparation_time || '15–20 mins',
        portionSize: p.portion_size || 'Serves 1–2',
        extraImages: p.extra_images || [],
        isAvailable: p.is_available === 1,
        isFeatured: p.is_featured === 1,
        isBestseller: p.is_bestseller === 1,
        sortOrder: p.sort_order ?? 0,
      })),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Create New Product
router.post('/products', adminAuth, async (req, res) => {
  try {
    const {
      name,
      categoryId,
      price,
      makingCost = 0,
      parcelCost = 0,
      takeawayExtraCost = 0,
      royaltyPoints,
      description,
      badge,
      image,
      ingredients,
      dietaryInfo,
      servingSuggestion,
      preparationTime,
      portionSize,
      extraImages,
      isAvailable,
      isFeatured,
      isBestseller,
      makingMaterials,
      packingMaterials,
    } = req.body

    if (!name || !name.trim()) return res.status(400).json({ error: 'Product name is required' })
    if (!categoryId) return res.status(400).json({ error: 'Category is required' })
    if (price === undefined || isNaN(parseFloat(price))) return res.status(400).json({ error: 'Valid price is required' })

    const id = `p_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`
    const numPrice = parseFloat(price)
    const numPoints = royaltyPoints !== undefined ? parseInt(royaltyPoints, 10) : Math.round(numPrice * 0.1)
    const defaultImage = image && image.trim() ? image.trim() : '/images/hero_chocolate.jpg'
    const now = new Date().toISOString()

    await Product.create({
      id,
      category_id: categoryId,
      name: name.trim(),
      price: numPrice,
      making_cost: Math.max(0, parseFloat(makingCost) || 0),
      parcel_cost: Math.max(0, parseFloat(parcelCost) || 0),
      takeaway_extra_cost: Math.max(0, parseFloat(takeawayExtraCost) || 0),
      royalty_points: numPoints,
      description: description || '',
      badge: badge || '',
      image: defaultImage,
      ingredients: ingredients || '',
      dietary_info: dietaryInfo || '100% Vegetarian, Eggless',
      serving_suggestion: servingSuggestion || '',
      preparation_time: preparationTime || '15–20 mins',
      portion_size: portionSize || 'Serves 1–2',
      extra_images: extraImages || [],
      is_available: isAvailable !== false ? 1 : 0,
      is_featured: isFeatured ? 1 : 0,
      is_bestseller: isBestseller ? 1 : 0,
      created_at: now,
    })

    await syncProductMaterials(id, makingMaterials, packingMaterials)

    res.json({ success: true, message: 'Product created successfully', productId: id })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Update Existing Product
router.patch('/products/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Product.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Product not found' })

    const updateFields = {}
    if (req.body.name !== undefined) updateFields.name = req.body.name.trim()
    if (req.body.price !== undefined) updateFields.price = parseFloat(req.body.price)
    if (req.body.makingCost !== undefined) updateFields.making_cost = Math.max(0, parseFloat(req.body.makingCost) || 0)
    if (req.body.parcelCost !== undefined) updateFields.parcel_cost = Math.max(0, parseFloat(req.body.parcelCost) || 0)
    if (req.body.takeawayExtraCost !== undefined) updateFields.takeaway_extra_cost = Math.max(0, parseFloat(req.body.takeawayExtraCost) || 0)
    if (req.body.royaltyPoints !== undefined) updateFields.royalty_points = parseInt(req.body.royaltyPoints, 10)
    if (req.body.isAvailable !== undefined) updateFields.is_available = req.body.isAvailable ? 1 : 0
    if (req.body.isFeatured !== undefined) updateFields.is_featured = req.body.isFeatured ? 1 : 0
    if (req.body.isBestseller !== undefined) updateFields.is_bestseller = req.body.isBestseller ? 1 : 0
    if (req.body.categoryId) updateFields.category_id = req.body.categoryId
    if (req.body.description !== undefined) updateFields.description = req.body.description
    if (req.body.badge !== undefined) updateFields.badge = req.body.badge
    if (req.body.image !== undefined) updateFields.image = req.body.image
    if (req.body.ingredients !== undefined) updateFields.ingredients = req.body.ingredients
    if (req.body.dietaryInfo !== undefined) updateFields.dietary_info = req.body.dietaryInfo
    if (req.body.servingSuggestion !== undefined) updateFields.serving_suggestion = req.body.servingSuggestion
    if (req.body.preparationTime !== undefined) updateFields.preparation_time = req.body.preparationTime
    if (req.body.portionSize !== undefined) updateFields.portion_size = req.body.portionSize
    if (req.body.extraImages !== undefined) updateFields.extra_images = req.body.extraImages

    await Product.updateOne({ id: req.params.id }, updateFields)
    await syncProductMaterials(req.params.id, req.body.makingMaterials, req.body.packingMaterials)

    res.json({ success: true, message: 'Product updated successfully' })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Bulk Daily Menu Selection
router.patch('/products-daily-menu', adminAuth, async (req, res) => {
  try {
    const { action, categoryId, productIds, isAvailable } = req.body
    const targetAvailability = isAvailable ? 1 : 0

    if (action === 'SET_ALL') {
      await Product.updateMany({}, { is_available: targetAvailability })
    } else if (action === 'SET_CATEGORY' && categoryId) {
      await Product.updateMany({ category_id: categoryId }, { is_available: targetAvailability })
    } else if (action === 'SET_PRODUCTS' && Array.isArray(productIds)) {
      await Product.updateMany({ id: { $in: productIds } }, { is_available: targetAvailability })
    }

    res.json({ success: true, message: 'Daily menu availability updated' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Delete Product
router.delete('/products/:id', adminAuth, async (req, res) => {
  try {
    const existing = await Product.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Product not found' })

    await Product.deleteOne({ id: req.params.id })
    res.json({ success: true, message: 'Product deleted successfully' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Manage Customers
router.get('/customers', adminAuth, async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit || '300', 10) || 300, 1), 1000)
    const page = Math.max(parseInt(req.query.page || '1', 10) || 1, 1)
    const search = (req.query.search || '').trim()
    const filter = search
      ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { mobile: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
          ],
        }
      : {}

    const [customers, total] = await Promise.all([
      Customer.find(filter, 'id name email mobile created_at')
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
    ])
    const customerIds = customers.map((c) => c.id)

    const [members, orderAgg] = await Promise.all([
      RoyaltyMember.find({ customer_id: { $in: customerIds } }).lean(),
      Order.aggregate([
        { $match: { customer_id: { $in: customerIds } } },
        {
          $group: {
            _id: '$customer_id',
            order_count: { $sum: 1 },
            total_spent: {
              $sum: { $cond: [{ $ne: ['$status', 'CANCELLED'] }, '$total_amount', 0] },
            },
          },
        },
      ]),
    ])
    const memberMap = {}
    for (const m of members) {
      memberMap[m.customer_id] = m
    }

    const orderMap = {}
    for (const o of orderAgg) {
      orderMap[o._id] = o
    }

    const result = customers.map((c) => {
      const mem = memberMap[c.id] || {}
      const ord = orderMap[c.id] || { order_count: 0, total_spent: 0 }
      return {
        id: c.id,
        name: c.name,
        email: c.email,
        mobile: c.mobile,
        created_at: c.created_at,
        royalty_id: mem.royalty_id || null,
        current_points: mem.current_points || 0,
        lifetime_points: mem.lifetime_points || 0,
        points_redeemed: mem.points_redeemed || 0,
        tier: mem.tier || 'MEMBER',
        order_count: ord.order_count,
        total_spent: ord.total_spent,
      }
    })

    res.json({ customers: result, total, page, limit })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Customer Drilldown
router.get('/customers/:id', adminAuth, async (req, res) => {
  try {
    const customer = await Customer.findOne({ id: req.params.id }).lean()
    if (!customer) return res.status(404).json({ error: 'Customer not found' })

    const member = await RoyaltyMember.findOne({ customer_id: customer.id }).lean()
    const orders = await Order.find({ customer_id: customer.id }).sort({ created_at: -1 }).lean()
    const transactions = await RoyaltyTransaction.find({ customer_id: customer.id }).sort({ created_at: -1 }).lean()

    res.json({
      customer,
      royalty: member,
      orders,
      transactions,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Delete Customer and All Associated Cascade Records (Zero foreign key issues)
router.delete('/customers/:id', adminAuth, async (req, res) => {
  try {
    const customerId = req.params.id
    const customer = await Customer.findOne({
      $or: [{ id: customerId }, { _id: customerId.match(/^[0-9a-fA-F]{24}$/) ? customerId : null }]
    })
    if (!customer) return res.status(404).json({ error: 'Customer not found' })

    const targetId = customer.id

    // 1. Find all orders placed by this customer
    const customerOrders = await Order.find({ customer_id: targetId }).lean()
    const orderIds = customerOrders.map((o) => o.id)
    const orderNumbers = customerOrders.map((o) => o.order_number)

    // 2. Cascade delete order items, KOTs, invoices, and status histories
    if (orderIds.length > 0) {
      await OrderItem.deleteMany({ order_id: { $in: orderIds } })
      await Invoice.deleteMany({ order_id: { $in: orderIds } })
      await OrderStatusHistory.deleteMany({ order_id: { $in: orderIds } })
      await KOT.deleteMany({
        $or: [
          { order_id: { $in: orderIds } },
          { order_number: { $in: orderNumbers } },
        ]
      })
      await Order.deleteMany({ customer_id: targetId })
    }

    // 3. Delete royalty records, tokens, redemptions, and reviews
    await RoyaltyTransaction.deleteMany({ customer_id: targetId })
    await RoyaltyMember.deleteMany({ customer_id: targetId })
    await RewardRedemption.deleteMany({ customer_id: targetId })
    await QRToken.deleteMany({ customer_id: targetId })
    await ProductReview.deleteMany({ customer_id: targetId })

    // 4. Delete customer record
    await Customer.deleteOne({ _id: customer._id })

    res.json({ success: true, message: `✓ Customer "${customer.name}" and all associated orders/royalty records have been deleted.` })
  } catch (err) {
    console.error('Error deleting customer:', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete Order and Cascade Associated Items/KOT
router.delete('/orders/:id', adminAuth, async (req, res) => {
  try {
    const orderId = req.params.id
    const order = await Order.findOne({
      $or: [
        { id: orderId },
        { order_number: orderId },
        { _id: orderId.match(/^[0-9a-fA-F]{24}$/) ? orderId : null }
      ]
    })
    if (!order) return res.status(404).json({ error: 'Order not found' })

    const targetId = order.id
    const targetNumber = order.order_number

    await OrderItem.deleteMany({ order_id: targetId })
    await Invoice.deleteMany({ $or: [{ order_id: targetId }, { order_number: targetNumber }] })
    await OrderStatusHistory.deleteMany({ order_id: targetId })
    await KOT.deleteMany({ $or: [{ order_id: targetId }, { order_number: targetNumber }] })
    await Order.deleteOne({ _id: order._id })

    res.json({ success: true, message: `✓ Order "${targetNumber}" deleted successfully.` })
  } catch (err) {
    console.error('Error deleting order:', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete / Dismiss KOT Ticket
router.delete('/kot/:id', adminAuth, async (req, res) => {
  try {
    const kotId = req.params.id
    const kot = await KOT.findOne({
      $or: [
        { id: kotId },
        { kot_number: kotId },
        { _id: kotId.match(/^[0-9a-fA-F]{24}$/) ? kotId : null }
      ]
    })
    if (!kot) return res.status(404).json({ error: 'KOT not found' })

    await KOT.deleteOne({ _id: kot._id })
    res.json({ success: true, message: `✓ KOT "${kot.kot_number}" removed from kitchen queue.` })
  } catch (err) {
    console.error('Error deleting KOT:', err)
    res.status(500).json({ error: err.message })
  }
})

// Edit / Update Royalty Transaction in Ledger (recalculates member balance delta)
router.put('/royalty/transactions/:id', adminAuth, async (req, res) => {
  try {
    const txId = req.params.id
    const tx = await RoyaltyTransaction.findOne({
      $or: [{ id: txId }, { _id: txId.match(/^[0-9a-fA-F]{24}$/) ? txId : null }],
    })
    if (!tx) return res.status(404).json({ error: 'Transaction not found' })

    const newAmount = req.body.amount !== undefined ? Math.max(0, parseInt(req.body.amount, 10) || 0) : tx.amount
    const newDirection = ['CREDIT', 'DEBIT'].includes(req.body.direction) ? req.body.direction : tx.direction
    const newType = req.body.type ? String(req.body.type).trim() : tx.type
    const newReason = req.body.reason !== undefined ? String(req.body.reason).trim() : tx.reason

    const oldSigned = tx.direction === 'CREDIT' ? Number(tx.amount || 0) : -Number(tx.amount || 0)
    const newSigned = newDirection === 'CREDIT' ? newAmount : -newAmount
    const diff = newSigned - oldSigned

    let updatedBalanceAfter = tx.balance_after
    if (diff !== 0 && tx.member_id) {
      const member = await RoyaltyMember.findOne({ id: tx.member_id })
      if (member) {
        const nextCurrent = Math.max(0, Number(member.current_points || 0) + diff)
        const nextLifetime = Math.max(
          0,
          Number(member.lifetime_points || 0) +
            (newDirection === 'CREDIT' ? newAmount : 0) -
            (tx.direction === 'CREDIT' ? Number(tx.amount || 0) : 0)
        )
        const nextRedeemed = Math.max(
          0,
          Number(member.points_redeemed || 0) +
            (newDirection === 'DEBIT' ? newAmount : 0) -
            (tx.direction === 'DEBIT' ? Number(tx.amount || 0) : 0)
        )
        await RoyaltyMember.updateOne(
          { _id: member._id },
          {
            current_points: nextCurrent,
            lifetime_points: nextLifetime,
            points_redeemed: nextRedeemed,
          }
        )
        updatedBalanceAfter = Math.max(0, Number(tx.balance_after || 0) + diff)
      }
    }

    await RoyaltyTransaction.updateOne(
      { _id: tx._id },
      {
        amount: newAmount,
        direction: newDirection,
        type: newType,
        reason: newReason || tx.reason,
        balance_after: updatedBalanceAfter,
      }
    )

    const updated = await RoyaltyTransaction.findOne({ _id: tx._id }).lean()
    res.json({ success: true, transaction: updated })
  } catch (err) {
    console.error('Error updating royalty transaction:', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete Royalty Transaction from Ledger
router.delete('/royalty/transactions/:id', adminAuth, async (req, res) => {
  try {
    const txId = req.params.id
    const tx = await RoyaltyTransaction.findOne({
      $or: [{ id: txId }, { _id: txId.match(/^[0-9a-fA-F]{24}$/) ? txId : null }]
    })
    if (!tx) return res.status(404).json({ error: 'Transaction not found' })

    await RoyaltyTransaction.deleteOne({ _id: tx._id })
    res.json({ success: true, message: '✓ Transaction record deleted from audit ledger.' })
  } catch (err) {
    console.error('Error deleting royalty transaction:', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete Reward Template
router.delete('/rewards/:id', adminAuth, async (req, res) => {
  try {
    const rewardId = req.params.id
    const reward = await Reward.findOne({
      $or: [{ id: rewardId }, { _id: rewardId.match(/^[0-9a-fA-F]{24}$/) ? rewardId : null }]
    })
    if (!reward) return res.status(404).json({ error: 'Reward not found' })

    await RewardRedemption.deleteMany({ reward_id: reward.id })
    await Reward.deleteOne({ _id: reward._id })
    res.json({ success: true, message: `✓ Reward "${reward.name}" deleted.` })
  } catch (err) {
    console.error('Error deleting reward:', err)
    res.status(500).json({ error: err.message })
  }
})

// Delete Reward Redemption Coupon
router.delete('/rewards/redemptions/:id', adminAuth, async (req, res) => {
  try {
    const redemptionId = req.params.id
    const red = await RewardRedemption.findOne({
      $or: [{ id: redemptionId }, { redemption_code: redemptionId }, { _id: redemptionId.match(/^[0-9a-fA-F]{24}$/) ? redemptionId : null }]
    })
    if (!red) return res.status(404).json({ error: 'Redemption coupon not found' })

    await RewardRedemption.deleteOne({ _id: red._id })
    res.json({ success: true, message: `✓ Redemption coupon "${red.redemption_code}" deleted.` })
  } catch (err) {
    console.error('Error deleting redemption coupon:', err)
    res.status(500).json({ error: err.message })
  }
})

// Manual Royalty Points Adjustment
router.post('/customers/:id/adjust-points', adminAuth, async (req, res) => {
  try {
    const { amount, direction, reason } = req.body
    const result = await manualPointAdjustment(req.params.id, amount, direction, reason, req.admin.id)
    res.json(result)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Royalty Ledger Audit View
router.get('/royalty/transactions', adminAuth, async (req, res) => {
  try {
    const { type, direction, search, limit = 100 } = req.query
    const filter = {}

    if (type) filter.type = type
    if (direction) filter.direction = direction

    const transactions = await RoyaltyTransaction.find(filter)
      .sort({ created_at: -1 })
      .limit(parseInt(limit, 10))
      .lean()

    const customerIds = [...new Set(transactions.map((t) => t.customer_id))]
    const memberIds = [...new Set(transactions.map((t) => t.member_id))]

    const customers = await Customer.find({ id: { $in: customerIds } }).lean()
    const members = await RoyaltyMember.find({ id: { $in: memberIds } }).lean()

    const custMap = {}
    for (const c of customers) custMap[c.id] = c
    const memMap = {}
    for (const m of members) memMap[m.id] = m

    let populated = transactions.map((t) => {
      const c = custMap[t.customer_id] || {}
      const m = memMap[t.member_id] || {}
      return {
        ...t,
        customer_name: c.name || 'Customer',
        customer_mobile: c.mobile || '',
        royalty_id: m.royalty_id || '',
      }
    })

    if (search) {
      const s = search.toLowerCase()
      populated = populated.filter(
        (t) =>
          t.customer_name.toLowerCase().includes(s) ||
          t.customer_mobile.includes(s) ||
          t.royalty_id.toLowerCase().includes(s) ||
          t.reason.toLowerCase().includes(s)
      )
    }

    res.json({ transactions: populated })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Rewards CRUD
router.get('/rewards', adminAuth, async (req, res) => {
  try {
    const rewards = await Reward.find().sort({ points_required: 1 }).lean()
    const redemptions = await RewardRedemption.find().sort({ created_at: -1 }).limit(100).lean()

    const rewardIds = redemptions.map((r) => r.reward_id)
    const customerIds = redemptions.map((r) => r.customer_id)

    const rewardDocs = await Reward.find({ id: { $in: rewardIds } }).lean()
    const custDocs = await Customer.find({ id: { $in: customerIds } }).lean()

    const rewMap = {}
    for (const r of rewardDocs) rewMap[r.id] = r.name
    const custMap = {}
    for (const c of custDocs) custMap[c.id] = c

    const populatedRedemptions = redemptions.map((r) => ({
      ...r,
      reward_name: rewMap[r.reward_id] || 'Reward',
      customer_name: custMap[r.customer_id]?.name || 'Customer',
      customer_mobile: custMap[r.customer_id]?.mobile || '',
    }))

    res.json({ rewards, redemptions: populatedRedemptions })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.post('/rewards', adminAuth, async (req, res) => {
  try {
    const { name, description, pointsRequired, discountType = 'FIXED', discountValue, minOrderValue = 0, validityDays = 30 } = req.body
    if (!name || !pointsRequired || !discountValue) {
      return res.status(400).json({ error: 'Name, points required and discount value are required' })
    }

    const id = `rew-${crypto.randomUUID()}`
    const now = new Date().toISOString()

    await Reward.create({
      id,
      name,
      description: description || '',
      points_required: parseInt(pointsRequired, 10),
      discount_type: discountType,
      discount_value: parseFloat(discountValue),
      min_order_value: parseFloat(minOrderValue),
      is_active: 1,
      validity_days: parseInt(validityDays, 10),
      created_at: now,
    })

    res.json({ success: true, message: 'Reward created' })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

router.patch('/rewards/:id', adminAuth, async (req, res) => {
  try {
    const { name, description, pointsRequired, discountValue, minOrderValue, isActive, validityDays } = req.body
    const existing = await Reward.findOne({ id: req.params.id })
    if (!existing) return res.status(404).json({ error: 'Reward not found' })

    const updateFields = {}
    if (name !== undefined) updateFields.name = name
    if (description !== undefined) updateFields.description = description
    if (pointsRequired !== undefined) updateFields.points_required = parseInt(pointsRequired, 10)
    if (discountValue !== undefined) updateFields.discount_value = parseFloat(discountValue)
    if (minOrderValue !== undefined) updateFields.min_order_value = parseFloat(minOrderValue)
    if (isActive !== undefined) updateFields.is_active = isActive ? 1 : 0
    if (validityDays !== undefined) updateFields.validity_days = parseInt(validityDays, 10)

    await Reward.updateOne({ id: req.params.id }, updateFields)

    res.json({ success: true, message: 'Reward updated' })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// ==========================================
// Product & Daily Menu Management Endpoints
// ==========================================

// Get All Products for Admin Management
router.get('/products', adminAuth, async (req, res) => {
  try {
    const categories = await Category.find().sort({ sort_order: 1 }).lean()
    const products = await Product.find().sort({ created_at: 1 }).lean()

    const catMap = {}
    for (const c of categories) {
      catMap[c.id] = { name: c.name, slug: c.slug }
    }

    const formattedProducts = products.map((p) => {
      const cInfo = catMap[p.category_id] || { name: 'Desserts', slug: 'desserts' }
      return {
        id: p.id,
        categoryId: p.category_id,
        categorySlug: cInfo.slug,
        category: cInfo.name,
        name: p.name,
        price: p.price,
        makingCost: p.making_cost || 0,
        parcelCost: p.parcel_cost || 0,
        takeawayExtraCost: p.takeaway_extra_cost || 0,
        royaltyPoints: p.royalty_points,
        description: p.description || '',
        badge: p.badge || '',
        image: p.image || '/images/products/Tiramisu.jpg',
        ingredients: p.ingredients || 'Belgian Cocoa, Fresh Cream, Pure Butter, Cane Sugar, Roasted Nuts',
        dietaryInfo: p.dietary_info || '100% Vegetarian, Eggless',
        servingSuggestion: p.serving_suggestion || 'Best served warm.',
        preparationTime: p.preparation_time || '15–20 mins',
        portionSize: p.portion_size || 'Serves 1–2',
        isFeatured: Boolean(p.is_featured),
        isBestseller: Boolean(p.is_bestseller),
        isAvailable: Boolean(p.is_available),
        createdAt: p.created_at,
      }
    })

    res.json({
      products: formattedProducts,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        color: c.color,
      })),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Create New Product
router.post('/products', adminAuth, async (req, res) => {
  try {
    const {
      name,
      categoryId,
      price,
      makingCost = 0,
      parcelCost = 0,
      takeawayExtraCost = 0,
      royaltyPoints,
      description = '',
      badge = '',
      image = '/images/products/Tiramisu.jpg',
      ingredients = '',
      dietaryInfo = '100% Vegetarian, Eggless',
      servingSuggestion = '',
      preparationTime = '15–20 mins',
      portionSize = 'Serves 1–2',
      isAvailable = true,
      isFeatured = false,
      isBestseller = false,
    } = req.body

    if (!name || !categoryId || price === undefined) {
      return res.status(400).json({ error: 'Name, category, and price are required' })
    }

    const id = `p-${Date.now()}`
    const now = new Date().toISOString()

    const product = await Product.create({
      id,
      category_id: categoryId,
      name: name.trim(),
      price: parseFloat(price),
      takeaway_extra_cost: Math.max(0, parseFloat(takeawayExtraCost) || 0),
      royalty_points: parseInt(royaltyPoints || Math.round(parseFloat(price) * 0.08), 10),
      description: description.trim(),
      badge: badge.trim(),
      image,
      ingredients: ingredients.trim(),
      dietary_info: dietaryInfo.trim(),
      serving_suggestion: servingSuggestion.trim(),
      preparation_time: preparationTime.trim(),
      portion_size: portionSize.trim(),
      is_available: isAvailable ? 1 : 0,
      is_featured: isFeatured ? 1 : 0,
      is_bestseller: isBestseller ? 1 : 0,
      created_at: now,
    })

    res.status(201).json({ success: true, product })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Update Existing Product
router.patch('/products/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params
    const updateData = {}

    if (req.body.name !== undefined) updateData.name = req.body.name.trim()
    if (req.body.categoryId !== undefined) updateData.category_id = req.body.categoryId
    if (req.body.price !== undefined) updateData.price = parseFloat(req.body.price)
    if (req.body.takeawayExtraCost !== undefined) updateData.takeaway_extra_cost = Math.max(0, parseFloat(req.body.takeawayExtraCost) || 0)
    if (req.body.royaltyPoints !== undefined) updateData.royalty_points = parseInt(req.body.royaltyPoints, 10)
    if (req.body.description !== undefined) updateData.description = req.body.description.trim()
    if (req.body.badge !== undefined) updateData.badge = req.body.badge.trim()
    if (req.body.image !== undefined) updateData.image = req.body.image
    if (req.body.ingredients !== undefined) updateData.ingredients = req.body.ingredients.trim()
    if (req.body.dietaryInfo !== undefined) updateData.dietary_info = req.body.dietaryInfo.trim()
    if (req.body.servingSuggestion !== undefined) updateData.serving_suggestion = req.body.servingSuggestion.trim()
    if (req.body.preparationTime !== undefined) updateData.preparation_time = req.body.preparationTime.trim()
    if (req.body.portionSize !== undefined) updateData.portion_size = req.body.portionSize.trim()
    if (req.body.isAvailable !== undefined) updateData.is_available = req.body.isAvailable ? 1 : 0
    if (req.body.isFeatured !== undefined) updateData.is_featured = req.body.isFeatured ? 1 : 0
    if (req.body.isBestseller !== undefined) updateData.is_bestseller = req.body.isBestseller ? 1 : 0

    const updated = await Product.findOneAndUpdate({ id }, updateData, { returnDocument: 'after' })
    if (!updated) return res.status(404).json({ error: 'Product not found' })

    res.json({ success: true, product: updated })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Delete Product
router.delete('/products/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params
    const deleted = await Product.deleteOne({ id })
    if (deleted.deletedCount === 0) return res.status(404).json({ error: 'Product not found' })

    res.json({ success: true, message: 'Product deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Bulk Daily Menu Toggle (Select all / Clear all / Category toggle)
router.patch('/products-daily-menu', adminAuth, async (req, res) => {
  try {
    const { action, categoryId, isAvailable = true } = req.body

    const statusVal = isAvailable ? 1 : 0
    const filter = {}

    if (action === 'SELECT_ALL') {
      await Product.updateMany({}, { is_available: 1 })
    } else if (action === 'CLEAR_ALL') {
      await Product.updateMany({}, { is_available: 0 })
    } else if (action === 'CATEGORY' && categoryId) {
      await Product.updateMany({ category_id: categoryId }, { is_available: statusVal })
    }

    res.json({ success: true, message: 'Daily menu updated' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
