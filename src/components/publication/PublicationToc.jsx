import { Fragment, useCallback, useEffect, useState } from 'react'

import './PublicationToc.css'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/* Chapters/sections fetched per page. */
const PAGE_SIZE = 20

/* Relative timestamp — "just now", "3 minutes ago", "2 months ago", … */
function timeAgo(value) {
  if (!value) return ''
  const then = new Date(value).getTime()
  if (Number.isNaN(then)) return ''

  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  const month = 30 * day
  const year = 365 * day
  const diff = Date.now() - then

  if (diff < minute) return 'just now'
  if (diff < hour) {
    const n = Math.floor(diff / minute)
    return `${n} minute${n > 1 ? 's' : ''} ago`
  }
  if (diff < day) {
    const n = Math.floor(diff / hour)
    return `${n} hour${n > 1 ? 's' : ''} ago`
  }
  if (diff < month) {
    const n = Math.floor(diff / day)
    return `${n} day${n > 1 ? 's' : ''} ago`
  }
  if (diff < year) {
    const n = Math.floor(diff / month)
    return `${n} month${n > 1 ? 's' : ''} ago`
  }
  const n = Math.floor(diff / year)
  return `${n} year${n > 1 ? 's' : ''} ago`
}

/* Volume/unit label shown above the list. */
function volumeLabel(type) {
  if (type === 'novel') return 'Volume 1'
  if (type === 'article') return 'Sections'
  return 'Chapters'
}

/* Prefix a chapter number with its unit label (omitted for poems/stories). */
function chapterLabel(type, number) {
  if (number == null) return ''
  return type === 'article' ? `Section ${number}` : `Chapter ${number}`
}

function SortIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6h16M4 12h10M4 18h6" />
    </svg>
  )
}

/**
 * Table of Contents for one publication.
 * Fetches the first page of chapters/sections plus the latest release, then
 * loads further pages on demand with cursor pagination. Single-unit works
 * (poems/stories with no sections) fall back to showing the work itself.
 */
export default function PublicationToc({ slug, type, total = 0, title, publishedAt, onOpenChapter }) {
  const [sections, setSections] = useState([])
  const [latest, setLatest] = useState(null)
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [count, setCount] = useState(total)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false)
  const [order, setOrder] = useState('asc') // asc | desc

  const load = useCallback(() => {
    if (!slug) {
      setStatus('error')
      return
    }

    let cancelled = false
    setStatus('loading')

    fetch(`${API_BASE}/api/publications/${encodeURIComponent(slug)}/sections?limit=${PAGE_SIZE}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`API error: ${res.status}`)
        return res.json()
      })
      .then((data) => {
        if (cancelled) return
        setSections(data.sections ?? [])
        setLatest(data.latest ?? null)
        setNextCursor(data.nextCursor ?? null)
        setHasMore(!!data.hasMore)
        setCount(data.total ?? total)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => { cancelled = true }
  }, [slug, total])

  /* Defer the loader so its state updates don't run synchronously in the effect,
     while still wiring up its cancellation on unmount / slug change. */
  useEffect(() => {
    let cleanup
    Promise.resolve().then(() => { cleanup = load() })
    return () => { if (cleanup) cleanup() }
  }, [load])

  async function loadMore() {
    if (loadingMore || !hasMore || !nextCursor) return

    setLoadingMore(true)
    try {
      const res = await fetch(
        `${API_BASE}/api/publications/${encodeURIComponent(slug)}/sections?limit=${PAGE_SIZE}&cursor=${encodeURIComponent(nextCursor)}`,
        { headers: { Accept: 'application/json' } },
      )
      if (!res.ok) throw new Error(`API error: ${res.status}`)
      const data = await res.json()
      setSections((prev) => [...prev, ...(data.sections ?? [])])
      setLatest((prev) => prev ?? data.latest ?? null)
      setNextCursor(data.nextCursor ?? null)
      setHasMore(!!data.hasMore)
    } catch {
      // Keep the chapters already shown if the next page fails.
    } finally {
      setLoadingMore(false)
    }
  }

  // A poem/story has no chapter list — show the work itself in its place.
  const isSingle = sections.length === 0 && !!title
  const items = isSingle
    ? [{ id: 'self', number: 1, title, publishedAt: publishedAt ?? null }]
    : sections
  const ordered = order === 'desc' ? [...items].reverse() : items

  if (status === 'loading') {
    return <div className="pub-toc__state" role="status" aria-live="polite">Loading chapters…</div>
  }

  if (status === 'error') {
    return <div className="pub-toc__state pub-toc__state--error" role="status">The table of contents is unavailable right now.</div>
  }

  if (items.length === 0) {
    return <div className="pub-toc__state" role="status">No chapters have been published yet.</div>
  }

  const showHeader = (!isSingle && latest) || items.length > 1

  return (
    <div className={`pub-toc${isSingle ? ' pub-toc--single' : ''}`}>
      {showHeader && (
        <Fragment>
          <div className="pub-toc__head">
            {!isSingle && latest && (
              <p className="pub-toc__latest">
                <span className="pub-toc__latest-label">Latest Release:</span>
                <button
                  type="button"
                  className="pub-toc__latest-link"
                  onClick={() => onOpenChapter(latest.number)}
                >
                  {chapterLabel(type, latest.number) ? `${chapterLabel(type, latest.number)}: ` : ''}
                  {latest.title}
                </button>
                <span className="pub-toc__latest-time">{timeAgo(latest.publishedAt)}</span>
              </p>
            )}

            {items.length > 1 && (
              <button
                type="button"
                className="pub-toc__sort"
                onClick={() => setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                aria-label={order === 'asc' ? 'Show newest chapters first' : 'Show oldest chapters first'}
                title={order === 'asc' ? 'Newest first' : 'Oldest first'}
              >
                <SortIcon />
              </button>
            )}
          </div>
          <hr className="pub-toc__rule" />
        </Fragment>
      )}

      {!isSingle && (
        <h3 className="pub-toc__volume">
          {volumeLabel(type)} <span className="pub-toc__count">{count} total</span>
        </h3>
      )}

      <ol className="pub-toc__list">
        {ordered.map((item) => (
          <li key={item.id}>
            <button type="button" className="pub-toc__item" onClick={() => onOpenChapter(item.number)}>
              <span className="pub-toc__num">{item.number}</span>
              <span className="pub-toc__copy">
                <span className="pub-toc__title">{item.title}</span>
                <span className="pub-toc__time">{timeAgo(item.publishedAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      {hasMore && (
        <button type="button" className="pub-toc__more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Loading…' : 'Load more chapters'}
        </button>
      )}
    </div>
  )
}
