import { Link, useLocation } from 'react-router-dom'

const HIDDEN_PREFIXES = ['/checkout', '/cart', '/auth', '/login', '/register', '/signup', '/orders', '/account']

export default function MobileOrderBar() {
  const { pathname } = useLocation()
  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null
  }

  return (
    <div className="mobile-order-bar">
      <Link to="/shop" className="mobile-order-bar__btn">
        Order Now
      </Link>
    </div>
  )
}
