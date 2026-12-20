import { useEffect, useState } from 'react'

/**
 * Tiny History-API router for the site.
 *
 * Every section has a real, crawlable URL (/poetry, /stories, /publication/x)
 * instead of a hash fragment, so search engines can index each page. Links keep
 * working with middle-click / "open in new tab" because they are real <a href>
 * anchors — only plain left-clicks are intercepted (see components/Link.jsx).
 */

/** Fired after every client-side navigation so subscribers re-render. */
const ROUTE_EVENT = 'app:route'

/** Top-level pages reachable by a single path segment. */
const SECTIONS = ['poetry', 'stories', 'novels', 'articles', 'photos', 'about', 'search', 'admin']

/** Split "/poetry#chapters" into its path and its hash (without the #). */
function splitTarget(to) {
  const hashIndex = to.indexOf('#')
  if (hashIndex === -1) return { path: to, hash: '' }
  return { path: to.slice(0, hashIndex), hash: to.slice(hashIndex + 1) }
}

function scrollToHash(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Navigate to an in-app path (e.g. "/poetry", "/search?q=x") without a reload. */
export function navigate(to, { replace = false } = {}) {
  const { path, hash } = splitTarget(to)
  const current = window.location.pathname + window.location.search

  // Nothing to do when we're already there and no anchor to scroll to.
  if (path === current && !hash) return

  if (replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)

  window.dispatchEvent(new Event(ROUTE_EVENT))

  if (hash) requestAnimationFrame(() => scrollToHash(hash))
  else window.scrollTo(0, 0)
}

function readLocation() {
  return {
    path: window.location.pathname,
    search: window.location.search,
    query: new URLSearchParams(window.location.search),
  }
}

/** Current route — re-reads on pushState/replaceState and browser back/forward. */
export function useRoute() {
  const [route, setRoute] = useState(readLocation)

  useEffect(() => {
    const update = () => setRoute(readLocation())
    window.addEventListener('popstate', update)
    window.addEventListener(ROUTE_EVENT, update)
    return () => {
      window.removeEventListener('popstate', update)
      window.removeEventListener(ROUTE_EVENT, update)
    }
  }, [])

  return route
}

/** Map a clean path to the page <App> should render. */
export function resolvePage(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/'

  const publication = path.match(/^\/publication\/([^/]+)$/)
  if (publication) return { page: 'publication', slug: decodeURIComponent(publication[1]) }

  const segment = path.slice(1)
  if (SECTIONS.includes(segment)) return { page: segment }

  return { page: 'home' }
}

/**
 * The site used hash URLs before (…/#poetry, …/#/publication/x). Rewrite those
 * old bookmarks and links to their clean paths on first load so nothing 404s
 * and the address bar stays tidy. Plain in-page anchors (#about-us) are ignored.
 */
export function normalizeLegacyHash() {
  const { hash } = window.location
  if (!hash || window.location.pathname !== '/') return

  let path = null
  if (hash.startsWith('#/publication/')) path = hash.slice(1)
  else if (hash.startsWith('#/search')) path = hash.slice(1)
  else if (/^#(home|poetry|stories|novels|articles|photos|about|admin)$/.test(hash)) {
    path = hash === '#home' ? '/' : `/${hash.slice(1)}`
  }

  if (path) window.history.replaceState(null, '', path)
}
