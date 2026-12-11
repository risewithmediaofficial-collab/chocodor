import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../data/content'
import OrderUpsellStrip from '../components/OrderUpsellStrip'

export default function CartPage() {
  const { items, updateQuantity, removeFromCart, quote, orderType, setOrderType, quoteLoading } = useCart()
  const navigate = useNavigate()

  return (
    <main className="page page--cart">
      <div className="container">
        <header className="page-header">
          <span className="section-label section-label--eyebrow">YOUR ORDER BAG</span>
          <h1 className="page-title">SHOPPING BAG</h1>
          <p className="page-desc">
            Review your chocolate creations and preview the Loyalty Points you&apos;ll earn upon delivery.
          </p>
        </header>

        {items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 20px', background: 'var(--white)', borderRadius: 'var(--radius-xl)', border: '1px solid rgba(61,37,30,0.1)' }}>
            <span style={{ fontSize: '3.5rem', display: 'block', marginBottom: '16px' }}>🍫</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', color: 'var(--cocoa-dark)', marginBottom: '8px' }}>
              Your Bag is Currently Empty
            </h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto 24px' }}>
              Explore our freshly baked waffles, layered Salankatia, brownies, and artisanal desserts.
            </p>
            <Link to="/menu" className="btn btn--gold">
              Explore Our Menu →
            </Link>
          </div>
        ) : (
          <div className="cart-layout">
            {/* Left: Line Items List */}
            <div className="cart-items-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--cocoa-dark)' }}>
                  Selected Items ({items.reduce((a, b) => a + b.quantity, 0)})
                </h3>
                <Link to="/menu" style={{ fontSize: '13px', fontWeight: 800, color: 'var(--caramel)', textDecoration: 'underline' }}>
                  + Add More Items
                </Link>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {items.map((item) => (
                  <div key={item.productId || item.id} className="cart-page-item">
                    <img src={item.image} alt={item.name} className="cart-page-item__img" />
                    <div className="cart-page-item__info">
                      <h4 className="cart-page-item__name">{item.name}</h4>
                      <div className="cart-page-item__meta">
                        <span className="cart-page-item__unit-price">{formatPrice(item.price)} each</span>
                      </div>
                      <div className="cart-page-item__actions">
                        <div className="product-modal__qty-selector">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId || item.id, item.quantity - 1)}
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId || item.id, item.quantity + 1)}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          className="cart-item__remove"
                          onClick={() => removeFromCart(item.productId || item.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <div className="cart-page-item__subtotal">
                      {formatPrice(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <OrderUpsellStrip />
            </div>

            {/* Right: Order Summary */}
            <div className="cart-summary-panel">
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--cocoa-dark)', marginBottom: '16px' }}>
                Order Summary
              </h3>

              {/* Order Type Toggle */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
                <button
                  type="button"
                  className={`btn ${orderType === 'DELIVERY' ? 'btn--gold' : 'btn--outline'}`}
                  style={{ flex: 1, padding: '10px', fontSize: '12px' }}
                  onClick={() => setOrderType('DELIVERY')}
                >
                  🛵 Delivery
                </button>
                <button
                  type="button"
                  className={`btn ${orderType === 'PICKUP' ? 'btn--gold' : 'btn--outline'}`}
                  style={{ flex: 1, padding: '10px', fontSize: '12px' }}
                  onClick={() => setOrderType('PICKUP')}
                >
                  🛍️ Self-Pickup
                </button>
              </div>

              {/* Breakdown */}
              <div className="cart-summary__lines">
                <div className="cart-summary__line">
                  <span>Items Subtotal</span>
                  <span>{formatPrice(quote.subtotal)}</span>
                </div>

                {orderType === 'DELIVERY' && (
                  <div className="cart-summary__line">
                    <span>Delivery Fee</span>
                    <span>{quote.deliveryFee === 0 ? <strong style={{ color: '#2E6F40' }}>FREE</strong> : formatPrice(quote.deliveryFee)}</span>
                  </div>
                )}

                {quote.rewardDiscount > 0 && (
                  <div className="cart-summary__line" style={{ color: '#2E6F40', fontWeight: 700 }}>
                    <span>Loyalty Reward Discount</span>
                    <span>−{formatPrice(quote.rewardDiscount)}</span>
                  </div>
                )}

                {quote.pointsDiscount > 0 && (
                  <div className="cart-summary__line" style={{ color: '#2E6F40', fontWeight: 700 }}>
                    <span>Loyalty Points ({quote.pointsRedeemedUsed} pts)</span>
                    <span>−{formatPrice(quote.pointsDiscount)}</span>
                  </div>
                )}

                <div className="cart-summary__line cart-summary__line--total">
                  <span>Grand Total</span>
                  <span>{formatPrice(quote.grandTotal)}</span>
                </div>
              </div>

              {/* Points to be earned callout */}
              <div className="cart-summary__points-banner">
                <div style={{ fontSize: '1.2rem', marginBottom: '2px' }}>👑</div>
                <div>
                  <strong>+{quote.totalRoyaltyPoints} Loyalty Points</strong> to be credited to your account upon order completion!
                </div>
              </div>

              <button
                type="button"
                className="btn btn--gold btn--full"
                style={{ marginTop: '20px', padding: '16px' }}
                onClick={() => navigate('/checkout')}
              >
                Proceed to Checkout ({formatPrice(quote.grandTotal)}) →
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
