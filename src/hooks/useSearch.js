/**
 * useSearch — submit-based quick search with cursor pagination.
 *
 * Nothing is fetched while the visitor types: the caller runs a search on form
 * submit. Re-submitting the same unchanged term is a no-op (no duplicate
 * request), the term must be at least MIN_SEARCH_LENGTH characters, and results
 * arrive one page at a time — `loadMore()` walks the cursor.
 *
 * `searchFn({ query, limit, cursor })` must resolve to
 * `{ results, nextCursor, hasMore }`.
 */

import { useCallback, useRef, useState } from 'react'

export const MIN_SEARCH_LENGTH = 2
const SEARCH_PAGE_SIZE = 20
const SEARCH_LOAD_ERROR = 'Could not search right now. Please try again.'

export function useSearch(searchFn, { pageSize = SEARCH_PAGE_SIZE } = {}) {
  const [query, setQuery] = useState('') // the term the current results belong to
  const [results, setResults] = useState([])
  const [status, setStatus] = useState('idle') // idle | loading | ready | error | loadingMore
  const [error, setError] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState(null)

  const lastQueryRef = useRef('') // last term that completed successfully
  const requestIdRef = useRef(0) // invalidates stale responses

  const runSearch = useCallback(
    async (raw) => {
      const term = String(raw ?? '').trim()

      // Too short → nothing to search; surface a gentle hint instead.
      if (term.length < MIN_SEARCH_LENGTH) {
        requestIdRef.current += 1
        lastQueryRef.current = ''
        setQuery('')
        setResults([])
        setHasMore(false)
        setNextCursor(null)
        setStatus('idle')
        setError(term ? `Type at least ${MIN_SEARCH_LENGTH} characters to search.` : null)
        return
      }

      // Same term as the visible results → skip the duplicate request.
      if (term === lastQueryRef.current) return

      requestIdRef.current += 1
      const id = requestIdRef.current
      setStatus('loading')
      setError(null)
      setQuery(term)

      try {
        const { results: rows, nextCursor: cursor, hasMore: more } = await searchFn({
          query: term,
          limit: pageSize,
        })
        if (id !== requestIdRef.current) return
        setResults(rows)
        setNextCursor(cursor)
        setHasMore(more)
        setStatus('ready')
        lastQueryRef.current = term
      } catch {
        if (id !== requestIdRef.current) return
        lastQueryRef.current = ''
        setResults([])
        setNextCursor(null)
        setHasMore(false)
        setStatus('error')
        setError(SEARCH_LOAD_ERROR)
      }
    },
    [searchFn, pageSize]
  )

  const loadMore = useCallback(async () => {
    if (!hasMore || !nextCursor || status === 'loading' || status === 'loadingMore') return
    const id = requestIdRef.current
    setStatus('loadingMore')
    setError(null)

    try {
      const { results: rows, nextCursor: cursor, hasMore: more } = await searchFn({
        query: lastQueryRef.current,
        limit: pageSize,
        cursor: nextCursor,
      })
      if (id !== requestIdRef.current) return
      setResults((prev) => [...prev, ...rows])
      setNextCursor(cursor)
      setHasMore(more)
      setStatus('ready')
    } catch {
      if (id !== requestIdRef.current) return
      setStatus('ready')
      setError(SEARCH_LOAD_ERROR)
    }
  }, [hasMore, nextCursor, status, searchFn, pageSize])

  const reset = useCallback(() => {
    requestIdRef.current += 1
    lastQueryRef.current = ''
    setQuery('')
    setResults([])
    setStatus('idle')
    setError(null)
    setHasMore(false)
    setNextCursor(null)
  }, [])

  return { query, results, status, error, hasMore, nextCursor, runSearch, loadMore, reset }
}
