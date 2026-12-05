import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ScrollReveal } from '../components/ScrollReveal'
import { useCart } from '../context/CartContext'
import { apiRequest } from '../api/client'
import { categories as defaultCategories, allProducts as defaultProducts, formatPrice } from '../data/content'
import { getComboItems } from '../utils/comboItems'

export default function MenuPage() {
  const [categories, setCategories] = useState(defaultCategories || [])
  const [products, setProducts] = useState(defaultProducts || [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const [searchParams] = useSearchParams()
  const [activeCategory, setActiveCategory] = useState(() => searchParams.get('cat') || 'ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [addedToast, setAddedToast] = useState(null)
  const [expandedComboId, setExpandedComboId] = useState(null)
  const [visibleCount, setVisibleCount] = useState(24)
  const menuContentRef = useRef(null)

  useEffect(() => {
    setVisibleCount(24)
  }, [activeCategory, searchQuery])

  const selectCategory = (slug) => {
    setActiveCategory(slug)
    requestAnimationFrame(() => {
      if (menuContentRef.current) {
        menuContentRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
    })
  }

  useEffect(() => {
    const cat = searchParams.get('cat')
    if (cat) setActiveCategory(cat)
  }, [searchParams])

  const navigate = useNavigate()
  const { items: cartItems, addToCart, updateQuantity } = useCart()

  const getCartQty = (productId) => {
    const found = cartItems.find((i) => String(i.productId || i.id) === String(productId))
    return found ? Number(found.quantity || 0) : 0
  }

  useEffect(() => {
    async function loadCatalogue() {
      try {
        const data = await apiRequest('/products')
        if (data && data.products && data.products.length > 0) {
          setCategories(data.categories || defaultCategories)
          setProducts(data.products)
        }
        setError(null)
      } catch (err) {
        console.warn('API sync notice, using local cached catalogue:', err.message)
        // Keep default categories and products loaded so user experience is never interrupted
      }
    }
    loadCatalogue()
  }, [])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return products.filter((p) => {
      const matchCategory =
        activeCategory === 'ALL' ||
        (p.category && p.category.toLowerCase() === activeCategory.toLowerCase()) ||
        (p.categorySlug && p.categorySlug.toLowerCase() === activeCategory.toLowerCase()) ||
        p.categoryId === activeCategory

      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)

      return matchCategory && matchSearch
    })
  }, [products, activeCategory, searchQuery])

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  )

  const handleAdd = (product, qty = 1, e) => {
    if (e) e.stopPropagation()
    const success = addToCart(product, qty)
    if (success) {
      setAddedToast(`Added ${qty} × ${product.name} to bag!`)
      setTimeout(() => setAddedToast(null), 2200)
    }
  }

  return (
    <main className="page page--shop page--menu">
      <div className="container menu-page-container">
        {/* Compact Search Bar */}
        <div className="menu-search-bar">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Search fried chicken, burgers, waffles, brownies, combos..."
            style={{
              width: '100%',
              padding: '11px 18px',
              borderRadius: 'var(--radius-pill)',
              border: '1.5px solid rgba(91, 35, 51, 0.18)',
              background: '#FFFFFF',
              fontSize: '14px',
              fontFamily: 'inherit',
              outline: 'none',
            }}
          />
        </div>

        {/* Mobile Horizontal Scrollable Category Strip */}
        <div className="menu-mobile-cats" role="tablist" aria-label="Menu Categories">
          <button
            type="button"
            className={`menu-mobile-pill ${activeCategory === 'ALL' ? 'menu-mobile-pill--active' : ''}`}
            onClick={() => setActiveCategory('ALL')}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => {
            const catProductCount = products.filter(
              (p) =>
                (p.categoryId && (p.categoryId === cat.id || p.categoryId === cat.slug)) ||
                (p.categorySlug && p.categorySlug.toLowerCase() === (cat.slug || '').toLowerCase()) ||
                (p.category && p.category.toLowerCase() === (cat.name || '').toLowerCase()) ||
                (p.category && p.category.toLowerCase() === (cat.slug || '').toLowerCase())
            ).length
            return (
              <button
                key={cat.id || cat.slug || cat.name}
                type="button"
                className={`menu-mobile-pill ${activeCategory === cat.slug ? 'menu-mobile-pill--active' : ''}`}
                onClick={() => setActiveCategory(cat.slug)}
              >
                {cat.name} ({catProductCount})
              </button>
            )
          })}
        </div>

        {/* Toast Alert */}
        <AnimatePresence>
          {addedToast && (
            <motion.div
              style={{
                position: 'fixed',
                bottom: '32px',
                right: '32px',
                zIndex: 9999,
                background: '#2B1712',
                color: '#FAF0E4',
                padding: '14px 24px',
                borderRadius: '16px',
                boxShadow: '0 12px 36px rgba(43,23,18,0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '14px',
                fontWeight: 700,
                border: '1px solid rgba(240,193,75,0.4)',
              }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
            >
              ✨ {addedToast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Desktop Sidebar + Products Grid Layout */}
        <div className="menu-split-layout">
          <aside className="menu-sidebar" aria-label="Menu Categories">
            <div className="menu-sidebar__title">Categories</div>
            <button
              type="button"
              className={`menu-sidebar__item ${activeCategory === 'ALL' ? 'menu-sidebar__item--active' : ''}`}
              onClick={() => selectCategory('ALL')}
            >
              <span>All Menu ({products.length})</span>
            </button>
            {categories.map((cat) => {
              const catProductCount = products.filter(
                (p) =>
                  (p.categoryId && (p.categoryId === cat.id || p.categoryId === cat.slug)) ||
                  (p.categorySlug && p.categorySlug.toLowerCase() === (cat.slug || '').toLowerCase()) ||
                  (p.category && p.category.toLowerCase() === (cat.name || '').toLowerCase()) ||
                  (p.category && p.category.toLowerCase() === (cat.slug || '').toLowerCase())
              ).length
              return (
                <button
                  key={cat.id || cat.slug || cat.name}
                  type="button"
                  className={`menu-sidebar__item ${activeCategory === cat.slug ? 'menu-sidebar__item--active' : ''}`}
                  onClick={() => selectCategory(cat.slug)}
                >
                  <span>{cat.name} ({catProductCount})</span>
                </button>
              )
            })}
          </aside>

          <div ref={menuContentRef} className="menu-content">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
                <span style={{ fontSize: '2rem', display: 'block', marginBottom: '12px' }}>🍫</span>
                <p>Loading fresh creations from kitchen...</p>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#BA1B1B' }}>
                <p>⚠️ {error}</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--cocoa-dark)' }}>No items found</p>
                <p>Try searching for another item or reset filters.</p>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  style={{ marginTop: '12px' }}
                  onClick={() => {
                    setActiveCategory('ALL')
                    setSearchQuery('')
                  }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className="menu-grid">
                  <AnimatePresence mode="popLayout">
                    {visibleProducts.map((product) => {
                    const inCartQty = getCartQty(product.id)
                    return (
                      <motion.article
                        key={product.id}
                        className="fav-card"
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.22 }}
                      >
                        {product.badge && (
                          <span className="fav-card__badge">{product.badge}</span>
                        )}

                        <div className="fav-card__image-wrap">
                          <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.onerror = null
                              e.currentTarget.src = '/images/hero_chocolate.jpg'
                            }}
                          />
                        </div>

                        <div className="fav-card__body">
                          <div className="fav-card__header">
                            <h3 className="fav-card__name">{product.name}</h3>
                            <span className="fav-card__price">{formatPrice(product.price)}</span>
                          </div>

                          {product.description && (
                            <p className="fav-card__desc">{product.description}</p>
                          )}

                          {(() => {
                            const comboItems = getComboItems(product)
                            if (comboItems.length === 0) return null
                            const isOpen = expandedComboId === product.id
                            return (
                              <div style={{ marginBottom: '10px' }}>
                                <button
                                  type="button"
                                  onClick={() => setExpandedComboId(isOpen ? null : product.id)}
                                  style={{
                                    width: '100%',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '7px 11px',
                                    borderRadius: '10px',
                                    border: '1px solid #E6C5CE',
                                    background: '#FBF3F5',
                                    color: '#5B2333',
                                    fontSize: '12px',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                >
                                  <span>🍱 Combo Items ({comboItems.length})</span>
                                  <span>{isOpen ? '▲' : '▼'}</span>
                                </button>
                                {isOpen && (
                                  <div
                                    style={{
                                      marginTop: '6px',
                                      padding: '8px 10px',
                                      borderRadius: '10px',
                                      background: '#FFFFFF',
                                      border: '1px solid rgba(61,37,30,0.12)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '4px',
                                      fontSize: '12px',
                                      color: 'var(--cocoa)',
                                      fontWeight: 600,
                                    }}
                                  >
                                    {comboItems.map((cItem, cIdx) => (
                                      <div key={cIdx} style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                                        <span style={{ color: '#5B2333', fontWeight: 900 }}>•</span>
                                        <span>{cItem}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          })()}

                          {inCartQty > 0 ? (
                            <div className="menu-qty-stepper">
                              <button
                                type="button"
                                onClick={() => updateQuantity(product.id, inCartQty - 1)}
                              >
                                −
                              </button>
                              <span>{inCartQty} in Bag</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(product.id, inCartQty + 1)}
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!product.isAvailable}
                              className="fav-card__add-btn"
                              onClick={(e) => handleAdd(product, 1, e)}
                            >
                              {product.isAvailable ? '+ Add to Cart' : 'Currently Unavailable'}
                            </button>
                          )}
                        </div>
                      </motion.article>
                    )
                  })}
                  </AnimatePresence>
                </div>
                {visibleCount < filteredProducts.length && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: '28px' }}>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setVisibleCount((prev) => prev + 24)}
                    >
                      Show More ({filteredProducts.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
