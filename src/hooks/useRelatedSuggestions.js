/**
 * useRelatedSuggestions — keep the "You May Also Like" grid full.
 *
 * A publication type's own library can hold fewer items than the five
 * suggestion slots, so scored same-type matches alone would show a short row.
 * This hook tops the same-type list up from every other published publication
 * (any type), so the grid always shows a complete row of five when the site
 * has enough publications.
 *
 * The cross-type pool is fetched once from GET /api/publications and cached by
 * TanStack Query (see src/lib/queryClient.js), so opening several pop-ups
 * reuses the same request.
 *
 * Environment variable:
 *   VITE_API_URL=http://localhost:4000   (set in .env)
 */

import { useQuery } from '@tanstack/react-query'

import { navigate } from '../lib/router'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/** Shared cache key — one cross-type pool for the whole app. */
const RELATED_POOL_QUERY_KEY = ['publications', 'related-pool']

/** Every published publication, newest first — the cross-type fill pool. */
async function fetchRelatedPool() {
  const res = await fetch(`${API_BASE}/api/publications?limit=50`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)

  const data = await res.json()
  return data?.publications ?? []
}

/**
 * Return the same-type suggestions, padded with other publications up to
 * `limit`. `currentId` is the open publication's id, which must never appear.
 */
export function useRelatedSuggestions(primary, currentId, limit = 5) {
  const ready = Boolean(API_BASE)
  const needsMore = primary.length < limit

  const { data } = useQuery({
    queryKey: RELATED_POOL_QUERY_KEY,
    queryFn: fetchRelatedPool,
    enabled: ready && needsMore,
  })

  if (!needsMore) return primary

  const related = [...primary]
  const seen = new Set(related.map((item) => item.id))
  for (const item of data ?? []) {
    if (related.length >= limit) break
    if (item.id === currentId || seen.has(item.id)) continue
    seen.add(item.id)
    related.push(item)
  }
  return related
}

/**
 * Open a suggestion. A same-type item swaps the pop-up in place; a suggestion
 * from another type opens its own publication page, which renders every type.
 */
export function openRelatedItem(item, currentType, onSelect) {
  if (item?.slug && item.type && currentType && item.type !== currentType) {
    navigate(`/publication/${item.slug}`)
    return
  }
  onSelect(item)
}
