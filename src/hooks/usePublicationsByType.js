/**
 * usePublicationsByType — library data for the Poem / Story / Novel / Article pages.
 *
 * Fetches GET /api/publications/type/:type, which returns every published
 * publication of that type (with its reader content) already shaped like the
 * page fixtures, so the existing components render real database data.
 *
 * Each type is cached separately by TanStack Query (see src/lib/queryClient.js),
 * so switching between the type pages and coming back reuses the cached list.
 *
 * On any failure — network, backend or database — the hook reports an error and
 * the page shows a "Could not load…" message.
 *
 * Environment variable:
 *   VITE_API_URL=http://localhost:4000   (set in .env)
 */

import { useQuery } from '@tanstack/react-query'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

const PUBLICATIONS_LOAD_ERROR =
  'Could not load, please reload or check the internet'

/** One cache entry per publication type. */
function publicationsByTypeQueryKey(type) {
  return ['publications', 'type', type ?? '']
}

/** Fetch a type's library list — shared by the hook and any manual fetches. */
async function fetchPublicationsByType(type) {
  const res = await fetch(`${API_BASE}/api/publications/type/${type}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)

  const data = await res.json()
  return data?.publications ?? []
}

export function usePublicationsByType(type) {
  const ready = Boolean(API_BASE && type)

  const query = useQuery({
    queryKey: publicationsByTypeQueryKey(type),
    queryFn: () => fetchPublicationsByType(type),
    enabled: ready,
  })

  if (!ready) {
    return { publications: [], loading: false, error: PUBLICATIONS_LOAD_ERROR }
  }

  return {
    publications: query.data ?? [],
    loading: query.isPending,
    error: query.isError ? PUBLICATIONS_LOAD_ERROR : null,
  }
}
