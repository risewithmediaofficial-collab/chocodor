import 'dotenv/config'
import zlib from 'node:zlib'
import express from 'express'
import cors from 'cors'
import { connectMongoDB } from './mongodb.js'
import { invalidateCache } from './utils/cache.js'
import authRoutes from './routes/auth.js'
import productRoutes from './routes/products.js'
import orderRoutes from './routes/orders.js'
import royaltyRoutes from './routes/royalty.js'
import adminRoutes from './routes/admin.js'
import posRoutes from './routes/pos.js'
import kotRoutes from './routes/kot.js'
import settingsRoutes from './routes/settings.js'
import reportsRoutes from './routes/reports.js'

const app = express()
const PORT = process.env.PORT || 5008

// Middlewares
app.use(cors())
app.use(express.json())

// Lightweight zero-dependency Gzip compression for JSON/text responses >= 1KB
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || ''
  if (!acceptEncoding.includes('gzip') || req.method === 'HEAD') return next()

  const origJson = res.json.bind(res)
  res.json = (body) => {
    const jsonStr = JSON.stringify(body)
    if (Buffer.byteLength(jsonStr) < 1024 || res.headersSent) {
      return origJson(body)
    }
    zlib.gzip(jsonStr, (err, compressed) => {
      if (err || res.headersSent) return origJson(body)
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Vary', 'Accept-Encoding')
      res.send(compressed)
    })
  }
  next()
})

// Invalidate catalogue cache immediately when admin mutates products or categories
app.use(['/api/admin/products', '/admin/products', '/api/admin/products-daily-menu', '/admin/products-daily-menu', '/api/admin/categories', '/admin/categories'], (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.on('finish', () => {
      if (res.statusCode < 400) invalidateCache('products:')
    })
  }
  next()
})

// API Routes (mounted on both /api/* and /* for reverse-proxy support)
app.use('/api/auth', authRoutes)
app.use('/auth', authRoutes)

app.use('/api/admin', adminRoutes)
app.use('/admin', (req, res, next) => {
  if (req.method === 'GET' && req.headers.accept?.includes('text/html')) {
    return next()
  }
  return adminRoutes(req, res, next)
})

app.use('/api/products', productRoutes)
app.use('/products', productRoutes)

app.use('/api/orders', orderRoutes)
app.use('/orders', orderRoutes)

app.use('/api/royalty', royaltyRoutes)
app.use('/royalty', royaltyRoutes)

app.use('/api/pos', posRoutes)
app.use('/pos', posRoutes)

app.use('/api/kot', kotRoutes)
app.use('/kot', kotRoutes)

app.use('/api/settings', settingsRoutes)
app.use('/settings', settingsRoutes)

app.use('/api/reports', reportsRoutes)
app.use('/reports', reportsRoutes)

// Root API Welcome & Status Dashboard
app.get('/', (req, res) => {
  const host = req.hostname || 'localhost'
  const clientUrl = process.env.CLIENT_URL || `http://${host}:8084`

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Choco D'or Backend API</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        body { background: #1C120C; color: #FAF6F0; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; }
        .card { background: #2A1C14; border: 1px solid rgba(229, 169, 59, 0.3); border-radius: 16px; padding: 36px; max-width: 580px; width: 100%; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
        .badge { display: inline-block; background: rgba(229, 169, 59, 0.15); color: #E5A93B; border: 1px solid #E5A93B; font-size: 11px; font-weight: 800; letter-spacing: 0.1em; padding: 6px 14px; border-radius: 999px; text-transform: uppercase; margin-bottom: 16px; }
        h1 { font-size: 26px; color: #FAF6F0; margin-bottom: 10px; }
        p { color: rgba(250, 246, 240, 0.7); font-size: 14px; line-height: 1.6; margin-bottom: 24px; }
        .btn-group { display: flex; flex-direction: column; gap: 12px; }
        .btn { display: inline-block; padding: 14px 20px; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 14px; transition: 0.2s; }
        .btn--gold { background: linear-gradient(135deg, #E5A93B, #C88D25); color: #1C120C; }
        .btn--dark { background: rgba(250, 246, 240, 0.08); color: #FAF6F0; border: 1px solid rgba(250, 246, 240, 0.15); }
        .status-dot { display: inline-block; width: 8px; height: 8px; background: #22C55E; border-radius: 50%; margin-right: 6px; box-shadow: 0 0 10px #22C55E; }
        .endpoints { margin-top: 24px; text-align: left; background: rgba(0,0,0,0.3); padding: 14px; border-radius: 8px; font-size: 12px; color: rgba(250,246,240,0.6); }
      </style>
    </head>
    <body>
      <div class="card">
        <span class="badge"><span class="status-dot"></span> Backend API Live (MongoDB 7.0)</span>
        <h1>🍫 Choco D'or REST API</h1>
        <p>You are viewing the MongoDB-backed backend API service (Port ${PORT}). The customer storefront and admin dashboard are served by the frontend container.</p>
        <div class="btn-group">
          <a href="${clientUrl}/admin" class="btn btn--gold">🚀 Open Admin & POS Portal (Port 8084) →</a>
          <a href="${clientUrl}" class="btn btn--dark">🛍️ Open Customer Boutique Storefront →</a>
        </div>
        <div class="endpoints">
          <strong>API Endpoints:</strong><br>
          • <code>GET /api/health</code> — Health check<br>
          • <code>GET /api/products</code> — 43 Confectionery catalogue items<br>
          • <code>POST /api/auth/login</code> — Customer authentication<br>
          • <code>POST /api/admin/login</code> — Staff/Admin POS authentication
        </div>
      </div>
    </body>
    </html>
  `)
})

// Auto-redirect /admin requests on backend port to the frontend admin portal
app.get(/^\/admin(?:\/.*)?$/, (req, res) => {
  const host = req.hostname || 'localhost'
  const clientUrl = process.env.CLIENT_URL || `http://${host}:8084`
  res.redirect(`${clientUrl}/admin`)
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', brand: "Choco D'or Krishnagiri", database: 'MongoDB', time: new Date().toISOString() })
})

// Connect MongoDB and Start Express Server
async function startServer() {
  await connectMongoDB()
  const server = app.listen(PORT, () => {
    console.log(`🍫 Choco D'or Backend running on http://localhost:${PORT} with MongoDB`)
  })
  server.on('error', (err) => {
    console.error(`❌ Server error on port ${PORT}:`, err.message)
  })
}

export { app }

if (process.env.NO_AUTO_START !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err)
    process.exit(1)
  })
}
