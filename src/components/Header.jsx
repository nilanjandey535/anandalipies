import { useState, useEffect, useCallback } from 'react'
import './Header.css'
import Link from './Link'
import SearchOverlay from './SearchOverlay'
import { useReturnFocus } from '../hooks/useReturnFocus'
import logo from '../assets/android-chrome-192x192.png'
import { useReaderTheme } from '../hooks/useReaderTheme'
import { useAdminAuth } from '../hooks/useAdminAuth'
import { useRoute } from '../lib/router'

const navLinks = [
  { label: 'Home',       labelBn: 'হোম',       href: '/'         },
  { label: 'Poetry',     labelBn: 'কবিতা',     href: '/poetry'   },
  { label: 'Stories',    labelBn: 'গল্প',       href: '/stories'  },
  { label: 'Novels',     labelBn: 'উপন্যাস',   href: '/novels'   },
  { label: 'Articles',   labelBn: 'প্রবন্ধ',   href: '/articles' },
  { label: 'Photos',     labelBn: 'আলোকচিত্র', href: '/photos'   },
  { label: 'About',      labelBn: 'পরিচয়',     href: '/about'    },
]

/* ---- Search icon ---- */
function SearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

/* ---- Close (X) icon ---- */
function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

/* ---- Admin board icon ---- */
function AdminIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </svg>
  )
}

/* ---- Theme toggle (sun ↔ moon) — mirrors the admin toggle ---- */
function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark'
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme'

  return (
    <button
      type="button"
      className="header__theme-toggle"
      onClick={onToggle}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {isDark ? (
          <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  )
}

export default function Header() {
  const [scrolled,     setScrolled]     = useState(false)
  const [drawerOpen,   setDrawerOpen]   = useState(false)
  const [searchOpen,   setSearchOpen]   = useState(false)

  /* The current URL drives which nav link is highlighted. */
  const { path } = useRoute()
  const activeLink = path.replace(/\/+$/, '') || '/'

  /* Reader colour theme (light by default, persisted). */
  const { theme, toggleTheme } = useReaderTheme()

  /* The admin entry is shown only to a signed-in admin. */
  const { status: authStatus } = useAdminAuth()
  const isAdmin = authStatus === 'authenticated'

  /* Closing the mobile drawer returns the reader to the hamburger that opened it. */
  useReturnFocus(drawerOpen)

  /* Open Quick Search from either the desktop or the mobile search button. */
  const openSearch = useCallback(() => {
    setDrawerOpen(false)
    setSearchOpen(true)
  }, [])

  /* ---- Scroll detection: add .scrolled + height shrink ---- */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  /* ---- Lock body scroll when drawer is open ---- */
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerOpen])

  /* ---- Close drawer on Escape key ---- */
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return (
    <>
      {/* ======================================================
          MAIN HEADER
          ====================================================== */}
      <header
        className={`header${scrolled ? ' scrolled' : ''}`}
        role="banner"
        aria-label="Site header"
      >
        <div className="container header__inner">

          {/* ---- LEFT: Brand Identity ---- */}
          <Link
            to="/"
            className="header__brand"
            aria-label="Ananda Lipies — Go to homepage"
          >
            <div className="header__logo-mark">
              <img src={logo} alt="Ananda Lipies logo" className="header__logo-img" />
            </div>

            <div className="header__brand-text">
              <span className="header__brand-name">ANANDA LIPIES</span>
              <span className="header__brand-bn">আনন্দ লিপি</span>
              <span className="header__tagline">Words That Keep Emotions Alive</span>
            </div>
          </Link>

          {/* ---- RIGHT: Desktop Navigation ---- */}
          <nav className="header__nav" aria-label="Primary navigation">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={`header__nav-link${activeLink === link.href ? ' active' : ''}`}
                onClick={closeDrawer}
                aria-current={activeLink === link.href ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}

            {/* Divider before search */}
            <span className="header__nav-divider" aria-hidden="true" />

            {/* Search icon */}
            <button className="header__search-btn" aria-label="Search the site" onClick={openSearch}>
              <SearchIcon />
            </button>

            {/* Light / dark theme toggle */}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />

            {/* Admin board — visible only to a signed-in admin */}
            {isAdmin && (
              <Link
                to="/admin"
                className="header__admin-btn"
                onClick={closeDrawer}
                aria-label="Open admin dashboard"
              >
                <AdminIcon />
                <span>Admin Board</span>
              </Link>
            )}
          </nav>

          {/* ---- MOBILE: controls (admin + theme + search + hamburger) ---- */}
          <div className="header__mobile-controls">
            {/* Admin entry — visible only to a signed-in admin */}
            {isAdmin && (
              <Link
                to="/admin"
                className="header__admin-btn header__admin-btn--compact"
                onClick={closeDrawer}
                aria-label="Open admin dashboard"
              >
                <AdminIcon />
                <span>Admin</span>
              </Link>
            )}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <button className="header__search-btn" aria-label="Search the site" onClick={openSearch}>
              <SearchIcon />
            </button>
            <button
              className="header__hamburger"
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              aria-controls="mobile-drawer"
              onClick={() => setDrawerOpen(o => !o)}
            >
              <span className="header__hamburger-line" />
              <span className="header__hamburger-line" />
              <span className="header__hamburger-line" />
            </button>
          </div>
        </div>
      </header>

      {/* ======================================================
          MOBILE BACKDROP — clicking it closes the drawer
          ====================================================== */}
      <div
        className={`drawer-backdrop${drawerOpen ? ' open' : ''}`}
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
      />

      {/* ======================================================
          MOBILE DRAWER — slides in from right
          ====================================================== */}
      <div
        id="mobile-drawer"
        className={`header__drawer${drawerOpen ? ' open' : ''}`}
        aria-label="Mobile navigation drawer"
        aria-hidden={!drawerOpen}
        role="dialog"
        aria-modal="true"
      >
        {/* Drawer top: brand + close button */}
        <div className="drawer__top">
          <div className="drawer__brand">
            <span className="drawer__brand-name">ANANDA LIPIES</span>
            <span className="drawer__brand-bn">আনন্দ লিপি</span>
          </div>
          <button
            className="drawer__close"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>

        {/* Drawer nav */}
        <nav className="drawer__nav" aria-label="Mobile navigation">
          {navLinks.map((link, i) => (
            <div key={link.href}>
              <Link
                to={link.href}
                className={`drawer__nav-link${activeLink === link.href ? ' active' : ''}`}
                onClick={closeDrawer}
                aria-current={activeLink === link.href ? 'page' : undefined}
              >
                <span className="drawer__nav-link-indicator" aria-hidden="true" />
                <span style={{ flex: 1 }}>{link.label}</span>
                <span style={{
                  fontFamily: 'var(--font-heading-bn)',
                  fontSize: '13px',
                  color: 'var(--text-muted)',
                  fontWeight: 400,
                }}>
                  {link.labelBn}
                </span>
              </Link>
              {/* Separator before About */}
              {i === 5 && <div className="drawer__nav-separator" role="separator" />}
            </div>
          ))}
        </nav>

        {/* Drawer footer */}
        <div className="drawer__footer">
          {/* Admin entry — visible only to a signed-in admin */}
          {isAdmin && (
            <Link
              to="/admin"
              className="drawer__admin-btn"
              onClick={closeDrawer}
              aria-label="Open admin dashboard"
            >
              <AdminIcon />
              <span>Admin Board</span>
            </Link>
          )}
          <p className="drawer__footer-tagline">
            Words That Keep Emotions Alive<br />
            শব্দে বাঁচে আবেগ, ছন্দে বাঁচে প্রাণ
          </p>
        </div>
      </div>

      {/* ======================================================
          QUICK SEARCH OVERLAY — opened from either search button
          ====================================================== */}
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
