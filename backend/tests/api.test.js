import test from 'node:test'
import assert from 'node:assert/strict'
import { getCache, setCache, invalidateCache } from '../utils/cache.js'
import { formatISTTime, formatISTDate, formatISTDateTime } from '../../frontend/src/utils/dateTime.js'

process.env.NO_AUTO_START = 'true'
process.env.SKIP_SEED = 'true'

const { connectMongoDB } = await import('../mongodb.js')
const { app } = await import('../index.js')

test('Cache utility stores, expires, and invalidates by prefix', async () => {
  invalidateCache()
  setCache('products:test', { ok: true }, 200)
  setCache('other:test', { ok: 2 }, 5000)

  assert.deepEqual(getCache('products:test'), { ok: true })
  invalidateCache('products:')
  assert.equal(getCache('products:test'), null)
  assert.deepEqual(getCache('other:test'), { ok: 2 })

  setCache('expiring:key', 'val', 25)
  await new Promise((r) => setTimeout(r, 45))
  assert.equal(getCache('expiring:key'), null)
})

test('IST dateTime formatter uses 12-hour AM/PM format (never 24-hour railway time)', () => {
  // 2026-12-05T10:48:00.000Z === 04:18 PM IST
  const iso = '2026-12-05T10:48:00.000Z'
  const timeStr = formatISTTime(iso)
  assert.match(timeStr, /04:18\s*PM/i)

  const dateStr = formatISTDate(iso)
  assert.match(dateStr, /05.*Dec.*2026/i)

  const dtStr = formatISTDateTime(iso)
  assert.match(dtStr, /05.*Dec.*2026.*04:18\s*PM/i)

  assert.equal(formatISTTime('invalid-date', 'N/A'), 'N/A')
})

test('Backend API integration (health, cache, gzip, auth, pagination, POS hold-to-parcel)', async (t) => {
  await connectMongoDB()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const port = server.address().port
  const BASE_URL = `http://127.0.0.1:${port}`

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    const mongoose = (await import('mongoose')).default
    await mongoose.disconnect()
  })

  // 1. Health endpoint
  const healthRes = await fetch(`${BASE_URL}/api/health`)
  assert.equal(healthRes.status, 200)
  const healthJson = await healthRes.json()
  assert.equal(healthJson.status, 'ok')

  // 2. Products endpoint: MISS then HIT + gzip compression
  const prodRes1 = await fetch(`${BASE_URL}/api/products`, {
    headers: { 'Accept-Encoding': 'gzip' },
  })
  assert.equal(prodRes1.status, 200)
  assert.equal(prodRes1.headers.get('x-cache'), 'MISS')
  const prodJson1 = await prodRes1.json()
  assert.ok(Array.isArray(prodJson1.categories) && prodJson1.categories.length > 0)
  assert.ok(Array.isArray(prodJson1.products) && prodJson1.products.length > 0)

  const prodRes2 = await fetch(`${BASE_URL}/api/products`)
  assert.equal(prodRes2.status, 200)
  assert.equal(prodRes2.headers.get('x-cache'), 'HIT')

  // 3. Settings endpoint
  const settingsRes = await fetch(`${BASE_URL}/api/settings`)
  assert.equal(settingsRes.status, 200)

  // 4. Admin login & authenticated endpoints
  const badLogin = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chocodor.com', password: 'wrong-password' }),
  })
  assert.equal(badLogin.status, 401)

  const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chocodor.com', password: 'chocodor2026' }),
  })
  assert.equal(loginRes.status, 200)
  const loginJson = await loginRes.json()
  assert.ok(loginJson.token, 'Expected admin JWT token')
  const payload = JSON.parse(Buffer.from(loginJson.token.split('.')[1], 'base64url').toString('utf8'))
  assert.equal(payload.exp - payload.iat, 365 * 24 * 60 * 60, 'Expected 365d JWT expiry')

  const authHeaders = { Authorization: `Bearer ${loginJson.token}` }

  // 5. Paginated customers endpoint
  const custRes = await fetch(`${BASE_URL}/api/admin/customers?page=1&limit=10`, { headers: authHeaders })
  assert.equal(custRes.status, 200)
  const custJson = await custRes.json()
  assert.ok(Array.isArray(custJson.customers))
  assert.equal(custJson.page, 1)
  assert.equal(custJson.limit, 10)
  assert.equal(typeof custJson.total, 'number')

  // 6. Orders endpoint
  const ordRes = await fetch(`${BASE_URL}/api/admin/orders?limit=20`, { headers: authHeaders })
  assert.equal(ordRes.status, 200)
  const ordJson = await ordRes.json()
  assert.ok(Array.isArray(ordJson.orders))

  // 7. Dashboard endpoint
  const dashRes = await fetch(`${BASE_URL}/api/admin/dashboard`, { headers: authHeaders })
  assert.equal(dashRes.status, 200)
  const dashJson = await dashRes.json()
  assert.equal(typeof dashJson.todayOrders, 'number')

  // 8. All remaining admin, POS, KOT, and reports module endpoints
  const moduleEndpoints = [
    '/api/admin/me',
    '/api/admin/nav-badges',
    '/api/admin/products',
    '/api/admin/royalty/transactions',
    '/api/admin/rewards',
    '/api/admin/staff',
    '/api/admin/operations',
    '/api/kot',
    '/api/reports/sales',
    '/api/pos/customers/search?q=999',
    '/api/pos/upi-qr?amount=100',
  ]
  for (const ep of moduleEndpoints) {
    const r = await fetch(`${BASE_URL}${ep}`, { headers: authHeaders })
    assert.equal(r.status, 200, `Expected 200 from ${ep}, got ${r.status}`)
  }

  // 9. End-to-end POS Hold Bill -> Switch to Parcel -> Verify takeawayExtraTotal -> Cleanup
  const parcelProd = prodJson1.products.find((p) => Number(p.takeawayExtraCost || 0) > 0 && p.isAvailable)
  if (parcelProd) {
    const holdRes = await fetch(`${BASE_URL}/api/pos/orders`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Test Walk-in',
        customerMobile: '9999999999',
        orderType: 'DINE_IN',
        tableOrTokenNo: 'Table 99',
        items: [{ productId: parcelProd.id, quantity: 2, orderType: 'DINE_IN', addons: [] }],
        holdBill: true,
        skipKot: true,
      }),
    })
    assert.equal(holdRes.status, 201)
    const holdJson = await holdRes.json()
    const orderId = holdJson.order?.id
    assert.ok(orderId, 'Expected created hold order id')
    assert.equal(Number(holdJson.order.takeaway_extra_total || 0), 0)

    const updRes = await fetch(`${BASE_URL}/api/pos/orders/${orderId}`, {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Test Walk-in',
        customerMobile: '9999999999',
        orderType: 'PICKUP',
        tableOrTokenNo: 'Token #99',
        items: [{ productId: parcelProd.id, quantity: 2, orderType: 'PICKUP', addons: [] }],
        holdBill: false,
        autoComplete: true,
        skipKot: true,
        paymentMethod: 'CASH',
      }),
    })
    assert.equal(updRes.status, 200)
    const updJson = await updRes.json()
    assert.equal(
      Number(updJson.order.takeaway_extra_total),
      Number(parcelProd.takeawayExtraCost) * 2,
      'Expected parcel charges to be added when held Dine-In bill is switched to Parcel'
    )

    // Cleanup test order
    const delRes = await fetch(`${BASE_URL}/api/admin/orders/${orderId}`, {
      method: 'DELETE',
      headers: authHeaders,
    })
    assert.equal(delRes.status, 200)
  }
})
