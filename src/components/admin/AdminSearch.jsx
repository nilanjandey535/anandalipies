import { useEffect, useRef, useState } from 'react'

import { MIN_SEARCH_LENGTH, useSearch } from '../../hooks/useSearch'
import { searchPublications } from '../../lib/adminApi'

const TYPE_LABELS = { poem: 'Poem', story: 'Story', novel: 'Novel', article: 'Article' }

/** useSearch expects `{ results, nextCursor, hasMore }`. */
async function adminSearch({ query, limit, cursor }) {
  const data = await searchPublications({ q: query, limit, cursor })
  return {
    results: data?.publications ?? [],
    nextCursor: data?.nextCursor ?? null,
    hasMore: Boolean(data?.hasMore),
  }
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

/**
 * Global Quick Search in the admin top bar — every publication, any status.
 *
 * Searches only on submit (never per keystroke), skips an unchanged repeat
 * search, and pages through the cursor. Picking a result opens that
 * publication in its type section for editing.
 */
export default function AdminSearch({ onSelect }) {
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const { query, results, status, error, hasMore, runSearch, loadMore } = useSearch(adminSearch)

  // Close the dropdown on an outside click or Escape.
  useEffect(() => {
    if (!open) return undefined
    function onPointer(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function handleSubmit(event) {
    event.preventDefault()
    runSearch(term)
    setOpen(true)
  }

  function handleSelect(item) {
    onSelect?.(item)
    setOpen(false)
  }

  const trimmed = term.trim()
  const tooShort = trimmed.length > 0 && trimmed.length < MIN_SEARCH_LENGTH
  const loading = status === 'loading'
  const loadingMore = status === 'loadingMore'
  const showEmpty = status === 'ready' && results.length === 0

  return (
    <div className="admin-search" ref={rootRef}>
      <form className="admin-search__form" role="search" onSubmit={handleSubmit}>
        <span className="admin-search__icon" aria-hidden="true"><SearchIcon /></span>
        <input
          className="admin-search__input"
          type="search"
          value={term}
          placeholder="Search all publications…"
          aria-label="Search all publications"
          autoComplete="off"
          onChange={(event) => setTerm(event.target.value)}
          onFocus={() => { if (results.length > 0) setOpen(true) }}
        />
        <button className="admin-btn admin-btn--ghost admin-search__submit" type="submit">Search</button>
      </form>

      {open && (
        <div className="admin-search__panel" role="dialog" aria-label="Search results">
          {error && <p className="admin-search__error" role="alert">{error}</p>}

          {!error && status === 'idle' && (
            <p className="admin-search__hint">
              Type at least {MIN_SEARCH_LENGTH} characters, then press Enter.
            </p>
          )}

          {!error && tooShort && (
            <p className="admin-search__hint">Keep typing — at least {MIN_SEARCH_LENGTH} characters.</p>
          )}

          {loading && <div className="admin-status"><span className="admin-spinner" />Searching…</div>}

          {showEmpty && <p className="admin-search__hint">No results for “{query}”.</p>}

          {results.length > 0 && (
            <>
              <p className="admin-search__count">
                {results.length} result{results.length === 1 ? '' : 's'} for “{query}”
              </p>

              <ul className="admin-search__results">
                {results.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="admin-search__result"
                      onClick={() => handleSelect(item)}
                    >
                      {item.coverImage && (
                        <img className="admin-search__thumb" src={item.coverImage} alt="" loading="lazy" />
                      )}
                      <span className="admin-search__result-body">
                        <span className="admin-search__result-top">
                          <span className="admin-pub-item__title">{item.title}</span>
                          <span className={`admin-badge admin-badge--${item.status}`}>{item.status}</span>
                        </span>
                        <span className="admin-pub-item__meta">
                          <span>{TYPE_LABELS[item.type] ?? item.type}</span>
                          <span>·</span>
                          <span>{item.language}</span>
                          {item.genres?.length > 0 && (
                            <>
                              <span>·</span>
                              <span>{item.genres.map((genre) => genre.name).join(', ')}</span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {hasMore && (
                <button
                  className="admin-btn admin-btn--ghost admin-search__more"
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
