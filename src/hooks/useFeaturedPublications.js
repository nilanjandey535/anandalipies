/**
 * useFeaturedPublications — data for the home "Featured Publications" section.
 *
 * Fetches GET /api/publications/latest-by-type, which returns up to two
 * publications for each type — poem, story, novel and article — best approved
 * reader rating first, then most recently updated.
 *
 * Values come straight from the database (title, excerpt, description, cover,
 * language, dates, approved rating) — nothing is hard-coded or language-specific.
 *
 * The result is cached by TanStack Query (see src/lib/queryClient.js), so
 * leaving and returning to the homepage reuses it instead of fetching again.
 *
 * On any failure — network, backend or database — the hook reports an error and
 * the section shows a "Could not load…" message.
 *
 * Environment variable:
 *   VITE_API_URL=http://localhost:4000   (set in .env)
 */

import { useQuery } from '@tanstack/react-query'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

export const PUBLICATIONS_LOAD_ERROR =
  'Could not load, please reload or check the internet'

/** Shared cache key — one entry for the whole app. */
const FEATURED_PUBLICATIONS_QUERY_KEY = ['publications', 'latest-by-type']

async function fetchLatestByType() {
  if (!API_BASE) throw new Error('API base URL is not configured')

  const res = await fetch(`${API_BASE}/api/publications/latest-by-type`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)

  const data = await res.json()
  return data?.groups ?? []
}

export function useFeaturedPublications() {
  const query = useQuery({
    queryKey: FEATURED_PUBLICATIONS_QUERY_KEY,
    queryFn: fetchLatestByType,
  })

  return {
    groups: query.data ?? [],
    loading: query.isPending,
    error: query.isError ? PUBLICATIONS_LOAD_ERROR : null,
  }
}
