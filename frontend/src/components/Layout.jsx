import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import TopBanner from './TopBanner'
import Navbar from './Navbar'
import Footer from './Footer'
import MobileOrderBar from './MobileOrderBar'
import CustomCursor from './CustomCursor'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function Layout() {
  const { pathname } = useLocation()
  const hideFooter = pathname.startsWith('/menu') || pathname.startsWith('/shop')

  return (
    <div className={hideFooter ? 'app-shell--locked' : undefined}>
      <ScrollToTop />
      <CustomCursor />
      <TopBanner />
      <Navbar />
      <Outlet />
      {!hideFooter && <Footer />}
      <MobileOrderBar />
    </div>
  )
}

