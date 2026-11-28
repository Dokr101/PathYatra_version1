import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Calculator, Compass, Map as MapIcon, Menu, Route, X } from 'lucide-react'
import logoMark from '../assets/logo-mark.png'
import { useAuth } from '../context/AuthContext'

/**
 * Fixed top header used on the landing page (parchment-matched over the
 * editorial hero, adding a subtle hairline border once scrolled) and on inner
 * public pages for guests.
 *
 * Always stays visible when scrolling down. The Budget link is unlocked only
 * once a traveller signs in.
 */
export function LandingHeader({ solid = false }: { solid?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(solid)
  const { user, openAuth } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (solid) {
      setScrolled(true)
      return undefined
    }

    const onScroll = () => {
      setScrolled(window.scrollY > 16)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [solid])

  const navClass =
    'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition-colors duration-200 hover:bg-paper-2 hover:text-ink'

  const accountClass =
    'inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-accent-strong'

  const accountLabel = user ? 'My Yatra' : 'Sign in'
  const accountAction = () => {
    setMenuOpen(false)
    if (!user) openAuth('Sign in to save trips, wishlists, reviews and budget tools.')
  }

  return (
    <header
      className={`no-print fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${
        scrolled
          ? 'border-b border-line bg-paper/95 shadow-sm backdrop-blur-md'
          : 'border-b border-transparent bg-paper/85 backdrop-blur-sm'
      }`}
    >
      <div className="landing-header-inner container-page relative flex h-[72px] items-center justify-between">
        {/* Logo in true navy & gold brand colours */}
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
          <img src={logoMark} alt="" className="h-8 w-8 object-contain" />
          <span className="whitespace-nowrap font-display text-lg font-semibold leading-none text-ink">
            PathYatra
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          <Link to="/explore" className={navClass}>
            <Compass size={15} /> Explore
          </Link>
          <Link to="/map" className={navClass}>
            <MapIcon size={15} /> Map
          </Link>
          {user ? (
            <Link to="/budget" className={navClass}>
              <Calculator size={15} /> Budget
            </Link>
          ) : null}

          <Link to="/plan" className={navClass}>
            <Route size={15} /> Plan
          </Link>

          <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />

          {user ? (
            <Link to="/mero-yatra" className={accountClass}>
              {accountLabel}
            </Link>
          ) : (
            <button type="button" onClick={accountAction} className={accountClass}>
              {accountLabel}
            </button>
          )}
        </nav>

        {/* Compact mobile menu button */}
        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper-2 md:hidden"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        {menuOpen && (
          <nav
            id="landing-mobile-navigation"
            aria-label="Mobile navigation"
            className="absolute inset-x-0 top-full z-50 grid gap-1 rounded-b-2xl border border-line bg-paper px-3 py-3 text-ink shadow-lg md:hidden"
          >
            <Link to="/explore" onClick={() => setMenuOpen(false)} className={navClass}>
              <Compass size={15} /> Explore
            </Link>
            <Link to="/map" onClick={() => setMenuOpen(false)} className={navClass}>
              <MapIcon size={15} /> Map
            </Link>
            {user ? (
              <Link to="/budget" onClick={() => setMenuOpen(false)} className={navClass}>
                <Calculator size={15} /> Budget
              </Link>
            ) : null}
            <Link to="/plan" onClick={() => setMenuOpen(false)} className={navClass}>
              <Route size={15} /> Plan your yatra
            </Link>
            {user ? (
              <Link to="/mero-yatra" onClick={() => setMenuOpen(false)} className={accountClass}>
                {accountLabel}
              </Link>
            ) : (
              <button type="button" onClick={accountAction} className={accountClass}>
                {accountLabel}
              </button>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
