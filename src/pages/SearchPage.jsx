import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import StoryModal from '../components/stories/StoryModal'
import NovelModal from '../components/novels/NovelModal'
import ArticleModal from '../components/articles/ArticleModal'
import BookModal from '../components/poetry/BookModal'
import OpeningOverlay from '../components/shared/OpeningOverlay'
import { MIN_SEARCH_LENGTH, useSearch } from '../hooks/useSearch'
import { useSeo } from '../hooks/useSeo'
import { navigate, useRoute } from '../lib/router'
import './SearchPage.css'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/* Result categories shown as tabs (DB `type` value → tab label). */
const TABS = [
  { key: 'all', label: 'All' },
  { key: 'poem', label: 'Poems' },
  { key: 'story', label: 'Stories' },
  { key: 'novel', label: 'Novels' },
  { key: 'article', label: 'Articles' },
]

/* Short label for a result's type badge. */
const TYPE_LABELS = { poem: 'Poem', story: 'Story', novel: 'Novel', article: 'Article' }

/**
 * GET /api/publications/search — the same quick-search endpoint the overlay
 * uses (published works of every type, cursor paginated).
 */
async function fetchPublicSearch({ query, limit, cursor }) {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  if (cursor) params.set('cursor', cursor)

  const res = await fetch(`${API_BASE}/api/publications/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)

  const data = await res.json()
  return {
    results: data?.publications ?? [],
    nextCursor: data?.nextCursor ?? null,
    hasMore: Boolean(data?.hasMore),
  }
}

/**
 * GET /api/publications/:slug/reader — the full library shape (chapters /
 * sections / characters) that the pop-up modals render. The search endpoint
 * only returns the light card DTO, so the reader shape is fetched on demand
 * when a result is opened.
 */
async function fetchPublicationReader(slug) {
  const res = await fetch(`${API_BASE}/api/publications/${encodeURIComponent(slug)}/reader`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  const data = await res.json()
  // The endpoint wraps the payload: { publication: { … } }.
  return data?.publication ?? null
}

function SearchIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

/** Wrap every case-insensitive occurrence of `term` in the title with a <mark>. */
function Highlight({ text = '', term = '' }) {
  const needle = term.trim().toLowerCase()
  if (!needle) return text

  const haystack = text.toLowerCase()
  const nodes = []
  let from = 0
  let at = haystack.indexOf(needle, from)
  let key = 0

  while (at !== -1) {
    if (at > from) nodes.push(text.slice(from, at))
    nodes.push(
      <mark key={key++} className="search-page__mark">{text.slice(at, at + needle.length)}</mark>
    )
    from = at + needle.length
    at = haystack.indexOf(needle, from)
  }
  if (from < text.length) nodes.push(text.slice(from))
  return nodes
}

/**
 * Search results page — the full-page counterpart of the quick-search overlay.
 * Reached at /search?q=… and renders every matching publication from the
 * existing search logic, loaded a page at a time as the reader scrolls
 * (cursor-based infinite scroll). Clicking a result opens that publication's
 * pop-up window in place instead of navigating away.
 */
export default function SearchPage() {
  const { query: urlQuery } = useRoute()
  const urlTerm = (urlQuery.get('q') ?? '').trim()

  useSeo({
    title: urlTerm ? `Search: “${urlTerm}” | Ananda Lipies` : 'Search | Ananda Lipies',
    description:
      'Search Bengali poems, stories, novels and articles by Ananda Manna on Ananda Lipies.',
    path: urlTerm ? `/search?q=${encodeURIComponent(urlTerm)}` : '/search',
    robots: 'noindex, follow',
  })

  // Remount on each new query so the results view starts from a clean slate —
  // input pre-filled, "All" tab selected, no modal open — like a fresh page load.
  return <SearchResults key={urlTerm} initialTerm={urlTerm} />
}

function SearchResults({ initialTerm }) {
  const [term, setTerm] = useState(initialTerm)
  const [tab, setTab] = useState('all')
  const { query, results, status, error, hasMore, runSearch, loadMore } = useSearch(fetchPublicSearch)

  // Pop-up state: the full library DTO currently open, the slug being fetched
  // and any load failure. `openItem` stays mounted while a related item loads.
  const [openItem, setOpenItem] = useState(null)
  const [openingSlug, setOpeningSlug] = useState(null)
  const [openingVisible, setOpeningVisible] = useState(false)
  const [openError, setOpenError] = useState(null)
  const openRequestRef = useRef(0)
  const openTimerRef = useRef(null)
  const sentinelRef = useRef(null)

  // Run the search for this page's term once, on mount.
  useEffect(() => {
    if (initialTerm) runSearch(initialTerm)
  }, [initialTerm, runSearch])

  // Cursor-based infinite scroll: observe a sentinel past the last result and
  // pull the next page while one exists. Re-observing after each page keeps it
  // loading when the sentinel is still on screen.
  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasMore) return undefined

    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) loadMore() },
      { rootMargin: '600px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, loadMore, results.length])

  const visible = useMemo(
    () => (tab === 'all' ? results : results.filter((item) => item.type === tab)),
    [results, tab]
  )

  // Same-type results feed each pop-up's "You May Also Like" list.
  const relatedPool = useMemo(
    () => (openItem ? results.filter((item) => item.type === openItem.type) : []),
    [results, openItem]
  )

  /** Stop the delayed "Opening…" timer and hide the spinner. */
  const stopOpeningSpinner = useCallback(() => {
    clearTimeout(openTimerRef.current)
    openTimerRef.current = null
    setOpeningVisible(false)
  }, [])

  /** Open a result's pop-up: fetch its full reader shape, then show the modal. */
  const handleOpen = useCallback(async (item) => {
    if (!item?.slug) return
    const id = openRequestRef.current + 1
    openRequestRef.current = id
    setOpeningSlug(item.slug)
    setOpenError(null)

    // Reveal the spinner only if the fetch is slow, so fast opens never flash.
    clearTimeout(openTimerRef.current)
    openTimerRef.current = setTimeout(() => setOpeningVisible(true), 300)

    try {
      const full = await fetchPublicationReader(item.slug)
      if (id !== openRequestRef.current) return
      if (!full) {
        stopOpeningSpinner()
        setOpeningSlug(null)
        setOpenError('Could not open this publication. Please try again.')
        return
      }
      stopOpeningSpinner()
      setOpenItem(full)
      setOpeningSlug(null)
    } catch {
      if (id !== openRequestRef.current) return
      stopOpeningSpinner()
      setOpeningSlug(null)
      setOpenError('Could not open this publication. Please try again.')
    }
  }, [stopOpeningSpinner])

  const handleClose = useCallback(() => {
    openRequestRef.current += 1
    stopOpeningSpinner()
    setOpenItem(null)
    setOpeningSlug(null)
    setOpenError(null)
  }, [stopOpeningSpinner])

  // Drop any pending spinner timer when the page unmounts.
  useEffect(() => () => clearTimeout(openTimerRef.current), [])

  function handleSubmit(event) {
    event.preventDefault()
    const next = term.trim()
    if (next.length < MIN_SEARCH_LENGTH) return
    setTab('all')
    const target = `/search?q=${encodeURIComponent(next)}`
    // Same URL won't trigger a route change, so search explicitly in that case.
    if (target === window.location.pathname + window.location.search) runSearch(next)
    else navigate(target)
  }

  const loading = status === 'loading'
  const loadingMore = status === 'loadingMore'
  const tooShort = term.trim().length > 0 && term.trim().length < MIN_SEARCH_LENGTH
  const activeLabel = TABS.find((item) => item.key === tab)?.label.toLowerCase()

  return (
    <>
      <Header />

      <main id="main-content" className="search-page">
        <div className="container">
          <form className="search-page__bar" role="search" onSubmit={handleSubmit}>
            <span className="search-page__bar-icon" aria-hidden="true"><SearchIcon /></span>
            <input
              className="search-page__input"
              type="search"
              value={term}
              placeholder="Search poems, stories, novels, articles…"
              aria-label="Search publications"
              autoComplete="off"
              autoFocus
              onChange={(event) => setTerm(event.target.value)}
            />
            <button className="search-page__submit" type="submit">Search</button>
          </form>

          {query && (
            <div className="search-page__tabs" role="tablist" aria-label="Result types">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  className={`search-page__tab${tab === item.key ? ' is-active' : ''}`}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className="search-page__meta">
            {loading && (
              <span className="search-page__status" role="status">
                <span className="search-page__spinner" aria-hidden="true" />Searching…
              </span>
            )}
            {!loading && error && <span className="search-page__error" role="alert">{error}</span>}
            {!loading && !error && query && (
              <span className="search-page__count">
                {visible.length} result{visible.length === 1 ? '' : 's'} for “{query}”
              </span>
            )}
          </div>

          {openError && <p className="search-page__error" role="alert">{openError}</p>}

          {!query && !loading && (
            <p className="search-page__hint">
              Type at least {MIN_SEARCH_LENGTH} characters, then press Enter or “Search”.
            </p>
          )}

          {tooShort && (
            <p className="search-page__hint">Keep typing — at least {MIN_SEARCH_LENGTH} characters.</p>
          )}

          {!loading && !error && query && visible.length === 0 && (
            <p className="search-page__hint">No {activeLabel} for “{query}”.</p>
          )}

          {visible.length > 0 && (
            <ul className="search-page__results">
              {visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="search-result"
                    onClick={() => handleOpen(item)}
                    aria-label={`Open ${TYPE_LABELS[item.type] ?? item.type}: ${item.title}`}
                    aria-busy={openingSlug === item.slug}
                  >
                    <span className="search-result__cover">
                      {item.coverImage
                        ? <img src={item.coverImage} alt="" loading="lazy" />
                        : <span className="search-result__cover-empty" aria-hidden="true" />}
                    </span>
                    <span className="search-result__body">
                      <span className="search-result__type">{TYPE_LABELS[item.type] ?? item.type}</span>
                      <span className="search-result__title">
                        <Highlight text={item.title} term={query} />
                      </span>
                      {item.genres?.length > 0 && (
                        <span className="search-result__tags">
                          {item.genres.map((genre) => (
                            <span key={genre} className="search-result__tag">{genre}</span>
                          ))}
                        </span>
                      )}
                      {(item.excerpt || item.description) && (
                        <span className="search-result__snippet">{item.excerpt || item.description}</span>
                      )}
                      <span className="search-result__meta">
                        {[item.language, item.publicationYear, item.dateEn || item.dateBn]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {loadingMore && (
            <p className="search-page__status search-page__status--more" role="status">
              <span className="search-page__spinner" aria-hidden="true" />Loading more…
            </p>
          )}
          {hasMore && <div ref={sentinelRef} className="search-page__sentinel" aria-hidden="true" />}
        </div>
      </main>

      {openingVisible && !openItem && <OpeningOverlay />}

      <StoryModal
        story={openItem?.type === 'story' ? openItem : null}
        stories={relatedPool}
        onClose={handleClose}
        onSelectStory={handleOpen}
      />
      <NovelModal
        novel={openItem?.type === 'novel' ? openItem : null}
        novels={relatedPool}
        onClose={handleClose}
        onSelectNovel={handleOpen}
      />
      <ArticleModal
        article={openItem?.type === 'article' ? openItem : null}
        articles={relatedPool}
        onClose={handleClose}
        onSelectArticle={handleOpen}
      />
      <BookModal
        book={openItem?.type === 'poem' ? openItem : null}
        books={relatedPool}
        onClose={handleClose}
        onSelectBook={handleOpen}
      />

      <Footer />
    </>
  )
}
