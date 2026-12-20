import { useCallback, useEffect, useRef, useState } from 'react'

import Link from '../Link'
import AdminAccount from './AdminAccount'
import AdminDashboard from './AdminDashboard'
import AdminMedia from './AdminMedia'
import AdminPublications from './AdminPublications'
import AdminPublicationReviews from './AdminPublicationReviews'
import AdminSearch from './AdminSearch'
import AdminReviews from './AdminReviews'
import AdminSessions from './AdminSessions'
import AdminThemeToggle from './AdminThemeToggle'
import AdminTypeManager from './AdminTypeManager'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'

const NAV = [
  { id: 'overview',     label: 'Overview',     icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { id: 'publications', label: 'Publications', icon: 'M4 4h9a3 3 0 013 3v13H7a3 3 0 01-3-3zM19 20V7' },
  { id: 'poems',        label: 'Poems',        icon: 'M8 6h11M8 12h11M8 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2' },
  { id: 'stories',      label: 'Stories',      icon: 'M5 4h12v16H7a2 2 0 01-2-2zM18 4v16' },
  { id: 'novels',       label: 'Novels',       icon: 'M4 6a2 2 0 012-2h7l5 5v11H6a2 2 0 01-2-2zM13 4v5h5' },
  { id: 'articles',     label: 'Articles',     icon: 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h4' },
  { id: 'reviews',      label: 'Reviews',      icon: 'M21 11a8 8 0 01-11.5 7.2L4 20l1.8-5.5A8 8 0 1121 11z' },
  { id: 'media',        label: 'Media',        icon: 'M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4' },
  { id: 'security',     label: 'Account',      icon: 'M7 10V7a5 5 0 0110 0v3M5 10h14v11H5zM12 15v2' },
  { id: 'sessions',     label: 'Sessions',     icon: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z' },
]

function NavIcon({ path }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

/**
 * Admin shell — sidebar navigation + top bar. Deliberately unrelated to the
 * public site chrome: no public Header or Footer, a fixed sidebar, and a
 * distinct content area. Overview, Publications, Media, Account and Sessions
 * are wired up; the remaining sections render a placeholder until their tools
 * are built.
 */
export default function AdminLayout({ admin, onLogout, onEmailChanged, theme, onToggleTheme }) {
  const [active, setActive] = useState('overview')
  const [focusPublication, setFocusPublication] = useState(null)
  /* When set, the dedicated per-publication reviews page replaces the section
     content; the section underneath stays mounted so its state is preserved. */
  const [reviewsPublication, setReviewsPublication] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const activeItem = NAV.find((item) => item.id === active) ?? NAV[0]
  const contentSections = ['overview', 'publications', 'poems', 'stories', 'novels', 'articles', 'reviews', 'media', 'security', 'sessions']
  const hasSection = contentSections.includes(active)

  /* Where the author was when they opened the per-publication reviews page, so
     “Exit” hands them back to that spot. */
  const reviewsOriginRef = useRef(null)

  /* Open a publication from the global search: switch to its type section and
     hand it to the type manager so it is selected for editing. */
  const openPublication = useCallback((publication) => {
    const sectionByType = { poem: 'poems', story: 'stories', novel: 'novels', article: 'articles' }
    setReviewsPublication(null)
    setActive(sectionByType[publication.type] ?? 'publications')
    setFocusPublication(publication)
  }, [])

  /* The type managers call this once they have selected the focused work. */
  const clearFocus = useCallback(() => setFocusPublication(null), [])

  /* Open the dedicated reviews page for one publication — remembering the view
     underneath, which stays mounted, so it can be restored on exit. */
  const openReviews = useCallback((publication) => {
    reviewsOriginRef.current = captureOrigin()
    setReviewsPublication(publication)
    window.scrollTo(0, 0)
  }, [])
  /* Exit returns to exactly the view the author came from. */
  const closeReviews = useCallback(() => setReviewsPublication(null), [])

  /* Once the reviews page has closed, put the author back where they opened it. */
  useEffect(() => {
    if (reviewsPublication) return
    const origin = reviewsOriginRef.current
    if (!origin) return
    reviewsOriginRef.current = null
    restoreOrigin(origin)
  }, [reviewsPublication])

  /* Pick a section from the mobile drawer and close it behind us. */
  const selectSection = useCallback((id) => {
    setReviewsPublication(null)
    setActive(id)
    setMenuOpen(false)
  }, [])

  /* Close the mobile section drawer on Escape. */
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar__lead">
          <span className="admin-topbar__mark" aria-hidden="true">আ</span>
          <h1 className="admin-topbar__title">{activeItem.label}</h1>
        </div>

        <AdminSearch onSelect={openPublication} />

        <div className="admin-topbar__right">
          <AdminThemeToggle theme={theme} onToggle={onToggleTheme} />
          <Link className="admin-topbar__site" to="/">View site ↗</Link>
          <span className="admin-topbar__email" title="Signed in as">{admin?.email}</span>
          <button type="button" className="admin-btn admin-btn--ghost admin-topbar__logout" onClick={() => onLogout()}>
            Sign out
          </button>
          <button
            type="button"
            className="admin-topbar__menu"
            aria-label={menuOpen ? 'Close sections menu' : 'Open sections menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="admin-topbar__menu-line" />
            <span className="admin-topbar__menu-line" />
            <span className="admin-topbar__menu-line" />
          </button>
        </div>
      </header>

      <aside className={`admin-sidebar${menuOpen ? ' is-open' : ''}`}>
        <div className="admin-sidebar__brand">
          <span className="admin-sidebar__mark" aria-hidden="true">আ</span>
          <span className="admin-sidebar__name">Anandalipi</span>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav__item${active === item.id ? ' is-active' : ''}`}
              aria-current={active === item.id ? 'page' : undefined}
              onClick={() => selectSection(item.id)}
            >
              <span className="admin-nav__icon"><NavIcon path={item.icon} /></span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar__foot">
          <Link className="admin-sidebar__site" to="/">View site ↗</Link>
          <button type="button" className="admin-sidebar__logout" onClick={() => onLogout()}>Sign out</button>
        </div>
      </aside>

      <div className="admin-content">
        <div hidden={Boolean(reviewsPublication)}>
          {active === 'overview' && <AdminDashboard onNavigate={setActive} />}
          {active === 'publications' && <AdminPublications onEditPublication={openPublication} />}
          {active === 'poems' && <AdminTypeManager type="poem" focusPublication={focusPublication} onFocusHandled={clearFocus} onViewReviews={openReviews} />}
          {active === 'stories' && <AdminTypeManager type="story" focusPublication={focusPublication} onFocusHandled={clearFocus} onViewReviews={openReviews} />}
          {active === 'novels' && <AdminTypeManager type="novel" focusPublication={focusPublication} onFocusHandled={clearFocus} onViewReviews={openReviews} />}
          {active === 'articles' && <AdminTypeManager type="article" focusPublication={focusPublication} onFocusHandled={clearFocus} onViewReviews={openReviews} />}
          {active === 'reviews' && <AdminReviews />}
          {active === 'media' && <AdminMedia />}
          {active === 'security' && (
            <AdminAccount admin={admin} onLogout={onLogout} onEmailChanged={onEmailChanged} />
          )}
          {active === 'sessions' && <AdminSessions />}
          {!hasSection && (
            <div className="admin-panel admin-status">
              <strong>{activeItem.label}</strong> management tools are coming soon.
            </div>
          )}
        </div>

        {reviewsPublication && (
          <AdminPublicationReviews publication={reviewsPublication} onExit={closeReviews} />
        )}
      </div>
    </div>
  )
}
