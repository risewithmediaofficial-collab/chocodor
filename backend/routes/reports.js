import express from 'express'
import { Order, OrderItem, PromotionLog, Expense, PurchaseEntry, Product } from '../models/index.js'

const router = express.Router()

router.get('/sales', async (req, res) => {
  try {
    const { range, fromDate, toDate, productId } = req.query
    const matchFilter = { status: { $ne: 'CANCELLED' } }

    let expDateFilter = null
    let purchaseDateFilter = null

    if (fromDate || toDate) {
      matchFilter.created_at = {}
      if (fromDate) matchFilter.created_at.$gte = `${fromDate}T00:00:00.000Z`
      if (toDate) matchFilter.created_at.$lte = `${toDate}T23:59:59.999Z`

      expDateFilter = {}
      if (fromDate) expDateFilter.$gte = fromDate
      if (toDate) expDateFilter.$lte = toDate

      purchaseDateFilter = matchFilter.created_at
    } else if (range === 'today') {
      const today = new Date().toISOString().split('T')[0]
      matchFilter.created_at = { $regex: `^${today}` }
      expDateFilter = today
      purchaseDateFilter = { $regex: `^${today}` }
    } else if (range === '7d') {
      const d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
      matchFilter.created_at = { $gte: d }
      expDateFilter = { $gte: d.slice(0, 10) }
      purchaseDateFilter = { $gte: d }
    } else if (range === '30d') {
      const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
      matchFilter.created_at = { $gte: d }
      expDateFilter = { $gte: d.slice(0, 10) }
      purchaseDateFilter = { $gte: d }
    }

    // 1. Total Metrics
    const totalsAgg = await Order.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          total_orders: { $sum: 1 },
          total_revenue: { $sum: '$total_amount' },
          total_subtotal: { $sum: '$subtotal' },
          total_first_order_discounts: { $sum: '$first_order_discount' },
          total_reward_discounts: { $sum: '$reward_discount' },
          total_extra_discounts: { $sum: '$extra_discount' },
          total_delivery_charges: { $sum: '$delivery_fee' },
          total_making_cost: { $sum: '$making_cost_total' },
          total_parcel_cost: { $sum: '$parcel_cost_total' },
          total_royalty_points_issued: { $sum: '$total_royalty_points' },
        },
      },
    ])
    const baseTotals = totalsAgg.length > 0
      ? totalsAgg[0]
      : {
          total_orders: 0,
          total_revenue: 0,
          total_subtotal: 0,
          total_first_order_discounts: 0,
          total_reward_discounts: 0,
          total_extra_discounts: 0,
          total_delivery_charges: 0,
          total_making_cost: 0,
          total_parcel_cost: 0,
          total_royalty_points_issued: 0,
        }

    // 2. Store Expenses & Purchases
    const expenseQuery = expDateFilter ? { date: expDateFilter } : {}
    const purchaseQuery = purchaseDateFilter ? { purchased_at: purchaseDateFilter } : {}
    const [expensesList, purchasesList, allProducts] = await Promise.all([
      Expense.find(expenseQuery).sort({ date: -1, created_at: -1 }).lean(),
      PurchaseEntry.find(purchaseQuery).sort({ purchased_at: -1 }).lean(),
      Product.find().sort({ name: 1 }).select('id name price making_cost parcel_cost').lean(),
    ])

    const totalExpenses = expensesList.reduce((s, e) => s + Number(e.amount || 0), 0)
    const totalPurchases = purchasesList.reduce((s, p) => s + Number(p.total_cost || 0), 0)

    const expCatMap = {}
    for (const exp of expensesList) {
      const cat = exp.category || 'Miscellaneous'
      if (!expCatMap[cat]) expCatMap[cat] = { category: cat, count: 0, total: 0 }
      expCatMap[cat].count += 1
      expCatMap[cat].total += Number(exp.amount || 0)
    }
    const expenseByCategory = Object.values(expCatMap).sort((a, b) => b.total - a.total)

    const grossProfit = Number(
      ((baseTotals.total_revenue || 0) - (baseTotals.total_making_cost || 0) - (baseTotals.total_parcel_cost || 0)).toFixed(2)
    )
    const netProfit = Number((grossProfit - totalExpenses - totalPurchases).toFixed(2))

    const totals = {
      ...baseTotals,
      total_expenses: totalExpenses,
      total_purchases: totalPurchases,
      gross_profit: grossProfit,
      net_profit: netProfit,
    }

    // 3. Online vs Offline Breakdown
    const sourceBreakdown = await Order.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$order_source',
          order_source: { $first: '$order_source' },
          count: { $sum: 1 },
          revenue: { $sum: '$total_amount' },
        },
      },
    ])

    // 4. Payment Method Breakdown
    const paymentBreakdown = await Order.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$payment_method',
          payment_method: { $first: '$payment_method' },
          count: { $sum: 1 },
          total_amount: { $sum: '$total_amount' },
        },
      },
    ])

    // 5. Product Sales, Costing & Profit Performance
    const matchingOrders = await Order.find(matchFilter, { id: 1 }).lean()
    const matchingOrderIds = matchingOrders.map((o) => o.id)

    const itemMatch = { order_id: { $in: matchingOrderIds } }
    if (productId) {
      itemMatch.product_id = productId
    }

    const rawProductSales = await OrderItem.aggregate([
      { $match: itemMatch },
      {
        $group: {
          _id: '$product_id',
          product_id: { $first: '$product_id' },
          name: { $first: '$product_name_snapshot' },
          quantity_sold: { $sum: '$quantity' },
          total_revenue: { $sum: '$subtotal' },
          making_cost_total: {
            $sum: { $multiply: [{ $ifNull: ['$making_cost_snapshot', 0] }, '$quantity'] },
          },
          parcel_cost_total: {
            $sum: { $multiply: [{ $ifNull: ['$parcel_cost_snapshot', 0] }, '$quantity'] },
          },
          total_points_issued: { $sum: '$total_points' },
        },
      },
      { $sort: { quantity_sold: -1 } },
      { $limit: 100 },
    ])

    const prodLookup = {}
    for (const pr of allProducts) prodLookup[pr.id] = pr

    const productSales = rawProductSales.map((row) => {
      const makingCost = Number(row.making_cost_total || 0)
      const parcelCost = Number(row.parcel_cost_total || 0)
      const totalCost = makingCost + parcelCost
      const profit = Number((Number(row.total_revenue || 0) - totalCost).toFixed(2))
      return {
        ...row,
        making_cost_total: Number(makingCost.toFixed(2)),
        parcel_cost_total: Number(parcelCost.toFixed(2)),
        total_cost: Number(totalCost.toFixed(2)),
        profit,
        unit_making_cost: prodLookup[row.product_id]?.making_cost || 0,
        unit_parcel_cost: prodLookup[row.product_id]?.parcel_cost || 0,
      }
    })

    // 6. Delivery Performance (Paid vs Free)
    const deliveryStatsAgg = await Order.aggregate([
      { $match: { ...matchFilter, order_type: 'DELIVERY' } },
      {
        $group: {
          _id: null,
          free_deliveries: {
            $sum: { $cond: [{ $eq: ['$delivery_fee', 0] }, 1, 0] },
          },
          paid_deliveries: {
            $sum: { $cond: [{ $gt: ['$delivery_fee', 0] }, 1, 0] },
          },
          delivery_revenue: { $sum: '$delivery_fee' },
        },
      },
    ])
    const deliveryStats = deliveryStatsAgg.length > 0
      ? deliveryStatsAgg[0]
      : { free_deliveries: 0, paid_deliveries: 0, delivery_revenue: 0 }

    // 7. First-Order Offer Stats
    const promoFilter = {}
    if (matchFilter.created_at) promoFilter.created_at = matchFilter.created_at
    const firstOrderStatsAgg = await PromotionLog.aggregate([
      { $match: promoFilter },
      {
        $group: {
          _id: null,
          offers_used: { $sum: 1 },
          total_discount_given: { $sum: '$discount_amount' },
        },
      },
    ])
    const firstOrderStats = firstOrderStatsAgg.length > 0
      ? firstOrderStatsAgg[0]
      : { offers_used: 0, total_discount_given: 0 }

    res.json({
      totals,
      sourceBreakdown,
      paymentBreakdown,
      productSales,
      expenseByCategory,
      expensesList: expensesList.slice(0, 50),
      allProducts: allProducts.map((p) => ({ id: p.id, name: p.name })),
      deliveryStats,
      firstOrderStats,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
