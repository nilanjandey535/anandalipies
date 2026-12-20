import { QueryClient } from '@tanstack/react-query'

/**
 * The app's single TanStack Query client.
 *
 * Fetched API data is cached in memory and reused across pages, so revisiting a
 * page (e.g. Home → Poetry → Home) shows the data straight away instead of
 * re-requesting it.
 *
 *   staleTime             data counts as fresh for 5 minutes — no refetch while
 *                         it is fresh, even if a component remounts.
 *   gcTime                unused cache entries are kept for 30 minutes before
 *                         being garbage-collected, so a page you return to within
 *                         that window still has its data.
 *   refetchOnWindowFocus  returning to the browser tab won't trigger a refetch.
 *   retry                 a failed request is retried once before reporting an error.
 *
 * This reduces repeated API requests; it does not promise the browser never
 * contacts the backend (stale data is still re-fetched on demand).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})
