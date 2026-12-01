import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const ROUTE_META = [
  {
    match: (p) => p === '/',
    title: "Choco D'or Krishnagiri — Best Eggless Desserts, Waffles, Brownies & Salankatia",
    description:
      "Order freshly crafted 100% eggless Salankatia, Belgian waffles, mini pancakes, brownies, bomboloni & cakes in Krishnagiri near Royakottai Flyover, Londenpet. Dine-in, parcel & delivery.",
  },
  {
    match: (p) => p.startsWith('/menu') || p.startsWith('/shop'),
    title: "Menu — Choco D'or Krishnagiri | Eggless Waffles, Brownies, Salankatia & Cakes",
    description:
      "Explore Choco D'or Krishnagiri full dessert menu: Pistachio & Biscoff Salankatia, Nutella Waffles, Mini Pancakes, Bomboloni, Tiramisu & Tres Leches. Order online or pickup in Londenpet.",
  },
  {
    match: (p) => p.startsWith('/delivery'),
    title: "Dessert & Cake Delivery in Krishnagiri — Choco D'or",
    description:
      "Fast fresh dessert & eggless cake delivery across Krishnagiri, Londenpet, Royakottai Road & Bayanapalli from Choco D'or. Call +91 7200121907.",
  },
  {
    match: (p) => p.startsWith('/royalty'),
    title: "Choco D'or Royalty Rewards — Earn Free Desserts in Krishnagiri",
    description:
      "Earn Choco D'or Royalty Points on every dine-in, takeaway, and online dessert order in Krishnagiri and redeem for free waffles, brownies & Salankatia.",
  },
  {
    match: (p) => p.startsWith('/story'),
    title: "Our Story — Choco D'or Artisanal Chocolate & Dessert Boutique, Krishnagiri",
    description:
      "Discover how Choco D'or brings handcrafted Belgian chocolate, eggless desserts, and fresh boutique baking to Krishnagiri, Tamil Nadu.",
  },
  {
    match: (p) => p.startsWith('/contact'),
    title: "Contact & Location — Choco D'or Krishnagiri (Near SBI Bank, Londenpet)",
    description:
      "Visit Choco D'or at Royakottai Flyover, near SBI Bank, Londenpet, Krishnagiri 635001 or call +91 7200121907 for custom cakes, party orders & table dining.",
  },
  {
    match: (p) => p.startsWith('/order-tracking') || p.startsWith('/orders'),
    title: "Track Your Order — Choco D'or Krishnagiri",
    description: "Track your live Choco D'or Krishnagiri dessert order status in real time.",
  },
]

function setMetaTag(attrName, attrValue, content) {
  let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attrName, attrValue)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

export default function RouteSEO() {
  const { pathname } = useLocation()

  useEffect(() => {
    const isAdmin = pathname.startsWith('/admin')
    const canonicalUrl = `https://chocodor.in${pathname === '/' ? '/' : pathname}`

    let link = document.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonicalUrl)

    if (isAdmin) {
      document.title = "Choco D'or POS & Admin — Krishnagiri"
      setMetaTag('name', 'robots', 'noindex, nofollow')
      return
    }

    setMetaTag('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1')
    const matched = ROUTE_META.find((r) => r.match(pathname))
    if (matched) {
      document.title = matched.title
      setMetaTag('name', 'description', matched.description)
      setMetaTag('property', 'og:title', matched.title)
      setMetaTag('property', 'og:description', matched.description)
      setMetaTag('property', 'og:url', canonicalUrl)
    }
  }, [pathname])

  return null
}
