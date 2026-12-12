import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'
import { Customer } from '../models/index.js'
import { createRoyaltyMember, getMemberByCustomerId } from '../services/royaltyService.js'

const router = express.Router()
export const JWT_SECRET = process.env.JWT_SECRET || 'chocodor-super-secret-token-key-2026'

const CUSTOMER_JWT_SECRETS = [
  process.env.JWT_SECRET,
  JWT_SECRET,
  'chocodor-super-secret-token-key-2026',
  'chocodor_super_secret_jwt_key_2026_luxury_indulgence',
].filter(Boolean)

export function verifyCustomerToken(token) {
  let lastErr = null
  for (const secret of [...new Set(CUSTOMER_JWT_SECRETS)]) {
    try {
      return jwt.verify(token, secret)
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr || new Error('Invalid or expired session')
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const token = header.split(' ')[1]
  try {
    const decoded = verifyCustomerToken(token)
    req.user = decoded
    next()
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' })
  }
}

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, mobile, password } = req.body

    if (!name || !email || !mobile || !password) {
      return res.status(400).json({ error: 'All fields are required' })
    }

    const cleanEmail = email.trim().toLowerCase()
    const cleanMobile = mobile.trim()

    const existing = await Customer.findOne({
      $or: [{ email: cleanEmail }, { mobile: cleanMobile }],
    })
    if (existing) {
      return res.status(400).json({ error: 'An account with this email or mobile number already exists' })
    }

    const customerId = `cust-${crypto.randomUUID()}`
    const passwordHash = bcrypt.hashSync(password, 10)
    const now = new Date().toISOString()

    const customer = await Customer.create({
      id: customerId,
      name: name.trim(),
      email: cleanEmail,
      mobile: cleanMobile,
      password_hash: passwordHash,
      saved_addresses: [],
      created_at: now,
    })

    // Automatically create Royalty Member account
    const member = await createRoyaltyMember(customerId)

    const token = jwt.sign({ id: customerId, email: cleanEmail, name: name.trim() }, JWT_SECRET, { expiresIn: '365d' })

    res.json({
      success: true,
      token,
      customer: {
        id: customerId,
        name: name.trim(),
        email: cleanEmail,
        mobile: cleanMobile,
        savedAddresses: [],
      },
      royalty: {
        royaltyId: member.royalty_id,
        currentPoints: member.current_points,
        lifetimePoints: member.lifetime_points,
        pointsRedeemed: member.points_redeemed,
        tier: member.tier,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Login
router.post('/login', async (req, res) => {
  try {
    const { emailOrMobile, password } = req.body
    if (!emailOrMobile || !password) {
      return res.status(400).json({ error: 'Email/Mobile and Password are required' })
    }

    const clean = emailOrMobile.trim().toLowerCase()
    const cleanMobile = emailOrMobile.trim().replace(/\D/g, '')

    const customer = await Customer.findOne({
      $or: [
        { email: clean },
        { mobile: emailOrMobile.trim() },
        { mobile: cleanMobile },
      ],
    })

    if (!customer) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your details.' })
    }

    let isValidPassword = false
    let usedMobileDefault = false
    if (customer.password_hash && bcrypt.compareSync(password, customer.password_hash)) {
      isValidPassword = true
      if (
        customer.must_change_password === true ||
        (password === customer.mobile && String(customer.email || '').endsWith('@chocodor.in'))
      ) {
        usedMobileDefault = true
      }
    } else if (
      (!customer.password_hash || customer.password_hash === '') &&
      (password === customer.mobile || password === cleanMobile)
    ) {
      // Auto-set mobile as hashed password for walk-in customer
      const newHash = bcrypt.hashSync(password, 10)
      await Customer.updateOne({ id: customer.id }, { password_hash: newHash, must_change_password: true })
      isValidPassword = true
      usedMobileDefault = true
    }

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your details.' })
    }

    let member = await getMemberByCustomerId(customer.id)
    if (!member) {
      member = await createRoyaltyMember(customer.id)
    }

    const token = jwt.sign({ id: customer.id, email: customer.email, name: customer.name }, JWT_SECRET, { expiresIn: '365d' })

    // Walk-in customers logging in for the 1st time with their mobile number must change password before accessing dashboard
    if (customer.must_change_password || usedMobileDefault) {
      return res.json({
        success: true,
        requiresPasswordChange: true,
        tempToken: token,
        customer: {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          mobile: customer.mobile,
        },
      })
    }

    res.json({
      success: true,
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        savedAddresses: customer.saved_addresses || [],
      },
      royalty: {
        royaltyId: member.royalty_id,
        currentPoints: member.current_points,
        lifetimePoints: member.lifetime_points,
        pointsRedeemed: member.points_redeemed,
        tier: member.tier,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Get Profile & Royalty Card
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const customer = await Customer.findOne({ id: req.user.id }).lean()
    if (!customer) return res.status(404).json({ error: 'Customer not found' })

    let member = await getMemberByCustomerId(customer.id)
    if (!member) {
      member = await createRoyaltyMember(customer.id)
    }

    res.json({
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        savedAddresses: customer.saved_addresses || [],
        createdAt: customer.created_at,
      },
      royalty: {
        royaltyId: member.royalty_id,
        currentPoints: member.current_points,
        lifetimePoints: member.lifetime_points,
        pointsRedeemed: member.points_redeemed,
        tier: member.tier,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Save address
router.post('/address', authMiddleware, async (req, res) => {
  try {
    const { address } = req.body
    if (!address) return res.status(400).json({ error: 'Address payload is required' })

    const customer = await Customer.findOne({ id: req.user.id })
    if (!customer) return res.status(404).json({ error: 'Customer not found' })

    const existing = customer.saved_addresses || []
    const updated = [address, ...existing.filter((a) => a.id !== address.id)].slice(0, 5)

    await Customer.updateOne({ id: req.user.id }, { saved_addresses: updated })

    res.json({ success: true, savedAddresses: updated })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Change Password (Customer can change password anytime)
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' })
    }

    const customer = await Customer.findOne({ id: req.user.id })
    if (!customer) return res.status(404).json({ error: 'Customer not found' })

    // Verify current password if customer has an existing password or check against their mobile
    let isCurrentValid = false
    if (customer.password_hash && currentPassword) {
      isCurrentValid = bcrypt.compareSync(currentPassword, customer.password_hash)
    } else if (
      currentPassword &&
      (currentPassword === customer.mobile || currentPassword === customer.mobile.replace(/\D/g, ''))
    ) {
      isCurrentValid = true
    }

    if (!isCurrentValid && customer.password_hash) {
      return res.status(400).json({ error: 'Incorrect current password' })
    }

    const newHash = bcrypt.hashSync(newPassword, 10)
    await Customer.updateOne({ id: req.user.id }, { password_hash: newHash, must_change_password: false })

    let member = await getMemberByCustomerId(customer.id)
    if (!member) {
      member = await createRoyaltyMember(customer.id)
    }
    const token = jwt.sign({ id: customer.id, email: customer.email, name: customer.name }, JWT_SECRET, { expiresIn: '365d' })

    res.json({
      success: true,
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        savedAddresses: customer.saved_addresses || [],
      },
      royalty: {
        royaltyId: member.royalty_id,
        currentPoints: member.current_points,
        lifetimePoints: member.lifetime_points,
        pointsRedeemed: member.points_redeemed,
        tier: member.tier,
      },
      message: 'Password changed successfully!',
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Update Profile (Name & Mobile)
router.post('/update-profile', authMiddleware, async (req, res) => {
  try {
    const { name, mobile, email } = req.body
    if (!name) return res.status(400).json({ error: 'Name is required' })

    const updates = { name: name.trim() }
    if (mobile) updates.mobile = mobile.trim()
    if (email) updates.email = email.trim().toLowerCase()

    await Customer.updateOne({ id: req.user.id }, updates)
    const customer = await Customer.findOne({ id: req.user.id }).lean()

    res.json({
      success: true,
      message: 'Profile updated successfully!',
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        savedAddresses: customer.saved_addresses || [],
        createdAt: customer.created_at,
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
