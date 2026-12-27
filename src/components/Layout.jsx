import { useLayoutEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer, { WhatsAppButton } from './Footer'
import CartDrawer from './CartDrawer'
import { USE_MOCK } from '../api/config'
import { useAuth } from '../store/auth'
import { themeFor, useTheme } from '../store/theme'
import PageTransition from './PageTransition'

const TITLES = {
  candle: 'GenzinIT — Hand-poured Soy Candles, Made in India',
  '3d': 'Custom 3D Printing in Bhopal: figurines, keychains, gifts | GenzinIT',
}

// Which look the current URL needs. Product pages: the clicked card passes its section along;
// on a direct visit ProductDetail sets the look once the product has loaded.
function useShopTheme({ pathname, search, state }) {
  const { theme, setTheme } = useTheme()
  const section = new URLSearchParams(search).get('section') || ''
  let wanted = 'candle'
  if (pathname === '/' || pathname === '/shop') wanted = themeFor(section)
  else if (pathname.startsWith('/product/')) wanted = state?.section ? themeFor(state.section) : null

  useLayoutEffect(() => { if (wanted) setTheme(wanted) }, [wanted, pathname, setTheme])
  useLayoutEffect(() => {
    const root = document.documentElement
    if (theme === '3d') root.dataset.shop = '3d'
    else delete root.dataset.shop
    document.title = TITLES[theme]
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === '3d' ? '#06201F' : '#3B2A22')
    return () => { delete root.dataset.shop }
  }, [theme])
  return { theme, section: pathname === '/' ? section : '' }
}

export function RequireAuth({ children }) {
  const user = useAuth((s) => s.user)
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return children
}

export default function Layout() {
  const location = useLocation()
  const { pathname } = location
  const { theme, section } = useShopTheme(location)

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, section])

  return (
    <div className="flex min-h-screen flex-col bg-cream font-sans text-cocoa">
      <div className="shop-light" aria-hidden="true" />
      <PageTransition theme={theme} pathname={pathname} section={section} />
      <Navbar />
      <main key={pathname} className="page-enter relative flex-1"><Outlet /></main>
      <Footer />
      <CartDrawer />
      <WhatsAppButton />
      {USE_MOCK && (
        <div className="fixed bottom-5 left-5 z-30 rounded-full bg-cocoa/80 px-3 py-1 text-[11px] text-cream">
          Demo mode · dummy data
        </div>
      )}
    </div>
  )
}
