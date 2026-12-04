import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useCart } from '../context/CartContext'
import { apiRequest } from '../api/client'
import { allProducts as fallbackProducts, formatPrice } from '../data/content'

export default function OrderUpsellStrip({ compact = false }) {
  const { items, addToCart } = useCart()
  const [catalogue, setCatalogue] = useState(fallbackProducts || [])

  useEffect(() => {
    let active = true
    apiRequest('/products')
      .then((res) => {
        if (active && Array.isArray(res?.products) && res.products.length > 0) {
          setCatalogue(res.products)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const cartIds = new Set(items.map((i) => String(i.productId || i.id)))
  const cartText = items.map((i) => String(i.name || '').toLowerCase()).join(' ')
  const hasBurger = /burger/.test(cartText)
  const hasSavory = /chicken|fries|burger|combo/.test(cartText)
  const hasDrink = /mojito|thickshake|milo/.test(cartText)

  // Prioritize high-conversion complementary items not already in cart
  const priorityMatchers = []
  if (hasBurger) priorityMatchers.push(/launch offer|french fries/i)
  if (!hasDrink) priorityMatchers.push(/mojito|thickshake/i)
  if (hasSavory) priorityMatchers.push(/peri peri fries|french fries|loaded fries|boneless/i)
  priorityMatchers.push(/brownie|bomboloni|waffle|tres leches/i)

  const picked = []
  const seen = new Set()

  for (const regex of priorityMatchers) {
    for (const p of catalogue) {
      if (picked.length >= 6) break
      const pId = String(p.id)
      if (cartIds.has(pId) || seen.has(pId) || p.isAvailable === false || p.is_available === 0) continue
      if (regex.test(p.name || '')) {
        picked.push(p)
        seen.add(pId)
      }
    }
  }

  for (const p of catalogue) {
    if (picked.length >= 6) break
    const pId = String(p.id)
    if (!cartIds.has(pId) && !seen.has(pId) && p.isAvailable !== false && p.is_available !== 0) {
      picked.push(p)
      seen.add(pId)
    }
  }

  if (picked.length === 0) return null

  return (
    <div className={`upsell-strip ${compact ? 'upsell-strip--compact' : ''}`}>
      <div className="upsell-strip__head">
        <div>
          <span className="upsell-strip__eyebrow">🔥 PAIR WITH YOUR ORDER</span>
          <h4 className="upsell-strip__title">Frequently Added Together</h4>
        </div>
      </div>

      <div className="upsell-strip__grid">
        {picked.map((prod, idx) => (
          <motion.div
            key={prod.id}
            className="upsell-card"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
          >
            <img
              src={prod.image || '/images/products/hero_chocolate.jpg'}
              alt={prod.name}
              className="upsell-card__img"
              loading="lazy"
            />
            <div className="upsell-card__body">
              <div className="upsell-card__name" title={prod.name}>
                {prod.name}
              </div>
              <div className="upsell-card__bottom">
                <span className="upsell-card__price">{formatPrice(prod.price)}</span>
                <button
                  type="button"
                  className="upsell-card__btn"
                  onClick={() => addToCart(prod, 1)}
                >
                  + Add
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
