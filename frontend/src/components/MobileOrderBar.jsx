import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, UtensilsCrossed, Crown, ShoppingBag, User } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'

const HIDDEN_PREFIXES = ['/checkout', '/auth', '/login', '/register', '/signup', '/admin', '/biller']

export default function MobileOrderBar() {
  const { pathname } = useLocation()
  const { totalCount } = useCart()
  const { customer, royalty, openLogin } = useAuth()

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null
  }

  const tabs = [
    { key: 'home', label: 'Home', to: '/', icon: Home, active: pathname === '/' },
    { key: 'menu', label: 'Menu', to: '/menu', icon: UtensilsCrossed, active: pathname.startsWith('/menu') || pathname.startsWith('/shop') || pathname.startsWith('/product') },
    {
      key: 'rewards',
      label: royalty ? `${royalty.currentPoints} Pts` : 'Rewards',
      to: '/royalty',
      icon: Crown,
      highlight: true,
      active: pathname.startsWith('/royalty'),
    },
    {
      key: 'cart',
      label: 'Bag',
      to: '/cart',
      icon: ShoppingBag,
      badge: totalCount,
      active: pathname.startsWith('/cart'),
    },
    {
      key: 'account',
      label: customer ? 'Account' : 'Sign In',
      to: customer ? '/account' : null,
      icon: User,
      active: pathname.startsWith('/account'),
    },
  ]

  return (
    <nav className="bk-bottom-bar" aria-label="Quick navigation">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const inner = (
          <span className={`bk-bottom-bar__item ${tab.active ? 'bk-bottom-bar__item--active' : ''} ${tab.highlight ? 'bk-bottom-bar__item--rewards' : ''}`}>
            {tab.active && (
              <motion.span
                layoutId="bkBottomActivePill"
                className="bk-bottom-bar__pill"
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              />
            )}
            <span className="bk-bottom-bar__icon-wrap">
              <Icon size={18} strokeWidth={tab.active ? 2.6 : 2.1} />
              {tab.badge > 0 && <span className="bk-bottom-bar__badge">{tab.badge}</span>}
            </span>
            <span className="bk-bottom-bar__label">{tab.label}</span>
          </span>
        )

        if (!tab.to) {
          return (
            <button
              key={tab.key}
              type="button"
              className="bk-bottom-bar__link"
              onClick={() => openLogin()}
            >
              {inner}
            </button>
          )
        }

        return (
          <Link key={tab.key} to={tab.to} className="bk-bottom-bar__link">
            {inner}
          </Link>
        )
      })}
    </nav>
  )
}
