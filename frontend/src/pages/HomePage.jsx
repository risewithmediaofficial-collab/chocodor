import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { apiRequest } from '../api/client'
import { allProducts as fallbackProducts, formatPrice } from '../data/content'
import RoyaltyPreview from '../components/home/RoyaltyPreview'

const QUICK_CATS = [
  { label: 'Combo Offers', emoji: '🍱', slug: 'combo-offers' },
  { label: 'Fried Chicken', emoji: '🍗', slug: 'fried-chicken' },
  { label: 'Chicken Burger', emoji: '🍔', slug: 'chicken-burger' },
  { label: 'Loaded Fries', emoji: '🍟', slug: 'chicken-loaded-fries' },
  { label: 'Waffles', emoji: '🧇', slug: 'waffles' },
  { label: 'Brownies', emoji: '🍫', slug: 'brownies' },
  { label: 'Thickshakes', emoji: '🥤', slug: 'thickshakes' },
  { label: 'Mojitos', emoji: '🍹', slug: 'mojitos' },
  { label: 'Laban', emoji: '🥣', slug: 'lalban' },
]

export default function HomePage() {
  const { customer, royalty, openRegister } = useAuth()
  const { addToCart } = useCart()
  const navigate = useNavigate()
  const [products, setProducts] = useState(fallbackProducts || [])

  useEffect(() => {
    let active = true
    apiRequest('/products')
      .then((res) => {
        if (active && Array.isArray(res?.products) && res.products.length > 0) {
          setProducts(res.products)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const comboProducts = products.filter(
    (p) =>
      p.isAvailable !== false &&
      p.is_available !== 0 &&
      /combo|feast|launch offer/i.test(`${p.name} ${p.category || ''}`)
  ).slice(0, 6)

  const featuredProducts = products.filter(
    (p) =>
      p.isAvailable !== false &&
      p.is_available !== 0 &&
      (p.isFeatured || p.isBestseller || p.is_featured || p.is_bestseller) &&
      !/combo|feast|launch offer/i.test(`${p.name} ${p.category || ''}`)
  ).slice(0, 8)

  const currentPts = Number(royalty?.currentPoints || 0)

  return (
    <main className="bk-home">
      {/* 1. Burger King–Style Crown Rewards & Points Highlight Strip */}
      <section className="bk-rewards-strip">
        <div className="container bk-rewards-strip__inner">
          <motion.div
            className="bk-rewards-strip__left"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            <span className="bk-rewards-strip__crown">👑</span>
            <div>
              {customer ? (
                <>
                  <div className="bk-rewards-strip__title">
                    Hi {customer.name.split(' ')[0]}! You have <strong>{currentPts} Points</strong> (Worth ₹{currentPts})
                  </div>
                  <div className="bk-rewards-strip__sub">
                    Redeem your points for instant discounts &amp; free treats on your next order.
                  </div>
                </>
              ) : (
                <>
                  <div className="bk-rewards-strip__title">
                    CHOCO D&apos;OR CROWN REWARDS • <strong>GET ₹20 OFF + EARN POINTS</strong>
                  </div>
                  <div className="bk-rewards-strip__sub">
                    Every ₹100 spent earns points you can redeem for ₹50, ₹100 &amp; ₹200 OFF rewards!
                  </div>
                </>
              )}
            </div>
          </motion.div>

          <div className="bk-rewards-strip__actions">
            {customer ? (
              <Link to="/account?tab=rewards" className="btn btn--gold btn--sm bk-pulse-btn">
                🎁 Redeem {currentPts} Pts →
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn--gold btn--sm bk-pulse-btn"
                onClick={() => openRegister('Join Choco D\'or Rewards to earn points & claim ₹20 OFF!')}
              >
                👑 Join &amp; Redeem →
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Animated Bold Hero Banner */}
      <section className="bk-hero">
        <div className="container bk-hero__grid">
          <motion.div
            className="bk-hero__copy"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <span className="bk-hero__badge">🔥 HOT &amp; FRESH IN KRISHNAGIRI</span>
            <h1 className="bk-hero__title">
              CRAVE IT.
              <br />
              ORDER IT.
              <br />
              <span>EARN REWARDS.</span>
            </h1>
            <p className="bk-hero__desc">
              Crispy Fried Chicken, Loaded Fries, Artisanal Waffles, Brownies &amp; Thickshakes — freshly made &amp; delivered fast.
            </p>
            <div className="bk-hero__cta-row">
              <Link to="/menu" className="btn btn--gold bk-hero__cta">
                Explore Menu &amp; Order →
              </Link>
              <Link to="/royalty" className="btn btn--outline bk-hero__cta-alt">
                👑 View Rewards
              </Link>
            </div>
          </motion.div>

          <motion.div
            className="bk-hero__visual"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <motion.div
              className="bk-hero__card"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <img
                src="/images/products/Pistachio_Salankatia.jpg"
                alt="Choco D'or Signatures"
                className="bk-hero__img"
              />
              <div className="bk-hero__card-overlay">
                <span className="bk-hero__card-tag">👑 BESTSELLER</span>
                <strong>Combo Offers from ₹179</strong>
                <span>Save up to ₹59 + Earn Crown Points</span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 3. Quick Category Strip */}
      <section className="bk-quick-cats">
        <div className="container">
          <div className="bk-quick-cats__scroll">
            {QUICK_CATS.map((cat, idx) => (
              <motion.button
                key={cat.slug}
                type="button"
                className="bk-cat-pill"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.03 }}
                whileHover={{ y: -3, scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate(`/menu?cat=${cat.slug}`)}
              >
                <span className="bk-cat-pill__emoji">{cat.emoji}</span>
                <span>{cat.label}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Combo Deals & Offers */}
      {comboProducts.length > 0 && (
        <section className="bk-section">
          <div className="container">
            <div className="bk-section__head">
              <div>
                <span className="bk-section__eyebrow">🔥 VALUE DEALS</span>
                <h2 className="bk-section__title">Combo Offers</h2>
              </div>
              <Link to="/menu" className="bk-section__link">
                Full Menu →
              </Link>
            </div>

            <div className="bk-card-grid">
              {comboProducts.map((product, idx) => (
                <motion.article
                  key={product.id}
                  className="bk-prod-card"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                  whileHover={{ y: -4 }}
                >
                  {product.badge && <span className="bk-prod-card__badge">{product.badge}</span>}
                  <div className="bk-prod-card__img-wrap">
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null
                        e.currentTarget.src = '/images/hero_chocolate.jpg'
                      }}
                    />
                  </div>
                  <div className="bk-prod-card__body">
                    <h3 className="bk-prod-card__name">{product.name}</h3>
                    <p className="bk-prod-card__desc">{product.description}</p>
                    <div className="bk-prod-card__foot">
                      <span className="bk-prod-card__price">{formatPrice(product.price)}</span>
                      <button
                        type="button"
                        className="bk-prod-card__add"
                        onClick={(e) => {
                          e.stopPropagation()
                          addToCart(product, 1)
                        }}
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Crowd Favourites */}
      <section className="bk-section bk-section--alt">
        <div className="container">
          <div className="bk-section__head">
            <div>
              <span className="bk-section__eyebrow">⭐ MOST ORDERED</span>
              <h2 className="bk-section__title">Popular Picks</h2>
            </div>
            <Link to="/menu" className="bk-section__link">
              View All ({products.length}) →
            </Link>
          </div>

          <div className="bk-card-grid">
            {featuredProducts.map((product, idx) => (
              <motion.article
                key={product.id}
                className="bk-prod-card"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                whileHover={{ y: -4 }}
              >
                {product.badge && <span className="bk-prod-card__badge">{product.badge}</span>}
                <div className="bk-prod-card__img-wrap">
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null
                      e.currentTarget.src = '/images/hero_chocolate.jpg'
                    }}
                  />
                </div>
                <div className="bk-prod-card__body">
                  <h3 className="bk-prod-card__name">{product.name}</h3>
                  <p className="bk-prod-card__desc">{product.description}</p>
                  <div className="bk-prod-card__foot">
                    <span className="bk-prod-card__price">{formatPrice(product.price)}</span>
                    <button
                      type="button"
                      className="bk-prod-card__add"
                      onClick={(e) => {
                        e.stopPropagation()
                        addToCart(product, 1)
                      }}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Rewards & Redeem Showcase */}
      <RoyaltyPreview />
    </main>
  )
}
