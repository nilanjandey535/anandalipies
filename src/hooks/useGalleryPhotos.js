/**
 * useGalleryPhotos — media for the Photography section and the Photos gallery.
 *
 * Fetches GET /api/media?mediaType=…, which returns the media_assets rows for
 * that media type. Each row's `object_key` is resolved server-side to a public
 * Tigris URL (`url`), which is what the UI renders.
 *
 * Cursor-based pagination is optional. Pass a `pageSize` to enable it:
 *   - the first page loads automatically,
 *   - `loadMore()` appends the next page using the server's `nextCursor`,
 *   - `hasMore` stays true until the last page has been loaded.
 * Without a `pageSize` the hook performs a single request (no "load more").
 *
 * Pages are cached by TanStack Query (see src/lib/queryClient.js), so the home
 * preview and the full gallery share one cache entry instead of re-fetching.
 *
 * On any failure — network, backend or database — the hook reports an error and
 * the UI shows a "Could not load…" message.
 *
 * Environment variable:
 *   VITE_API_URL=http://localhost:4000   (set in .env)
 */

import { useCallback, useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

const PHOTOS_LOAD_ERROR =
  'Could not load, please reload or check the internet'

function toPhoto(item) {
  return {
    id: item.id,
    src: item.url,
    alt: item.altText ?? '',
    width: item.width ?? null,
    height: item.height ?? null,
  }
}

async function fetchPage(mediaType, pageSize, cursor) {
  const params = new URLSearchParams({ mediaType })
  if (pageSize) params.set('limit', String(pageSize))
  if (cursor) params.set('cursor', cursor)

  const res = await fetch(`${API_BASE}/api/media?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

export function useGalleryPhotos({ mediaType = 'home_gallery', pageSize } = {}) {
  const enabled = Boolean(API_BASE)

  const query = useInfiniteQuery({
    queryKey: ['media', mediaType, pageSize ?? null],
    queryFn: ({ pageParam }) => fetchPage(mediaType, pageSize, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) =>
      lastPage?.hasMore && lastPage?.nextCursor ? lastPage.nextCursor : undefined,
    enabled,
  })

  const photos = useMemo(
    () =>
      (query.data?.pages ?? []).flatMap((page) =>
        (page?.media ?? []).filter((item) => item?.url).map(toPhoto)
      ),
    [query.data]
  )

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query

  const loadMore = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage) return undefined
    return fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  return {
    photos,
    loading: enabled ? query.isPending : false,
    error: !enabled || query.isError ? PHOTOS_LOAD_ERROR : null,
    hasMore: enabled ? Boolean(query.hasNextPage) : false,
    loadingMore: enabled ? query.isFetchingNextPage : false,
    loadMore,
  }
}
