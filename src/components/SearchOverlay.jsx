import { useEffect, useRef, useState } from 'react'

import { MIN_SEARCH_LENGTH } from '../hooks/useSearch'
import { useReturnFocus } from '../hooks/useReturnFocus'
import { navigate } from '../lib/router'
import './SearchOverlay.css'

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

/**
 * Quick Search launcher — opened from the header search button.
 *
 * Submitting sends the reader to the full search results page
 * (/search?q=…), which runs the search and lists every match. A term needs
 * at least MIN_SEARCH_LENGTH characters before it is accepted.
 */
export default function SearchOverlay({ open, onClose }) {
  const [term, setTerm] = useState('')
  const inputRef = useRef(null)

  /* Closing the overlay returns focus to the button that opened it. */
  useReturnFocus(open)

  // Clear the field when the overlay closes.
  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) setTerm('')
  }

  // Focus the field on open.
  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  // Escape closes the overlay, and body scroll is locked while it is open.
  useEffect(() => {
    if (!open) return undefined
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  function handleSubmit(event) {
    event.preventDefault()
    const next = term.trim()
    if (next.length < MIN_SEARCH_LENGTH) return
    navigate(`/search?q=${encodeURIComponent(next)}`)
    onClose()
  }

  const tooShort = term.trim().length > 0 && term.trim().length < MIN_SEARCH_LENGTH

  return (
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Search publications" onClick={onClose}>
      <div className="search-overlay__panel" onClick={(event) => event.stopPropagation()}>
        <div className="search-overlay__head">
          <form className="search-overlay__form" role="search" onSubmit={handleSubmit}>
            <span className="search-overlay__icon" aria-hidden="true"><SearchIcon /></span>
            <input
              ref={inputRef}
              className="search-overlay__input"
              type="search"
              value={term}
              placeholder="Search poems, stories, novels, articles…"
              aria-label="Search publications"
              autoComplete="off"
              onChange={(event) => setTerm(event.target.value)}
            />
            <button className="search-overlay__submit" type="submit">Search</button>
          </form>
          <button
            className="search-overlay__close"
            type="button"
            aria-label="Close search"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="search-overlay__body">
          <p className="search-overlay__hint">
            {tooShort
              ? `Keep typing — at least ${MIN_SEARCH_LENGTH} characters.`
              : 'Press Enter or “Search” to see every matching publication.'}
          </p>
        </div>
      </div>
    </div>
  )
}
