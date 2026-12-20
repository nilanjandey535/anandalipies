import { LRUCache } from 'lru-cache'

/**
 * In-process LRU cache shared by the read-only public endpoints.
 *
 * This is a cache of *query results*, not of the database itself: the first
 * request runs the SQL against Neon PostgreSQL and stores the shaped response,
 * and every request within the TTL reuses that stored value instead of running
 * the query again.
 *
 * Scope and lifetime:
 *   - Entries live only in this Node.js process, so a restart (or a free-tier
 *     instance going to sleep) empties the cache. That is fine — the value is
 *     simply rebuilt from Neon on the next request.
 *   - `max`  — keep at most 500 entries; the least-recently-used is evicted first.
 *   - `ttl`  — an entry is served for 5 minutes, then the next request refetches.
 *
 * Invalidation: writers never wait for the TTL. After a database write succeeds
 * they call invalidateByPrefix() (via the helpers each service exports) so the
 * next reader sees the new state immediately. See the admin services.
 */
const cache = new LRUCache({
  max: 500,
  ttl: 1000 * 60 * 5,
})

export default cache

/* =============================================================
   Key scheme
   -------------------------------------------------------------
   Every key is namespaced "group:…" so related entries share a prefix and can
   be dropped together with invalidateByPrefix(). Build keys through `cacheKeys`
   instead of writing strings by hand, so the prefix a writer invalidates always
   matches the keys a reader stored.
   ============================================================= */
export const cacheKeys = {
  /** Featured Publications section on the home page. */
  homepageFeatured: () => 'publications:featured',

  /** GET /api/publications — the paginated "latest publications" list. */
  publicationList: ({ sort = 'publishedAt:desc', featured, limit, offset = 0 } = {}) =>
    `publications:list:${sort}:${featured ?? 'any'}:${limit ?? ''}:${offset}`,

  /** GET /api/publications/type/:type — one type's library listing. */
  publicationsByType: (type, { limit, offset = 0 } = {}) =>
    `publications:type:${type}:${limit ?? ''}:${offset}`,

  /** GET /api/publications/:slug — the detail page metadata. */
  publicationDetail: (slug) => `publications:detail:${slug}`,

  /** GET /api/publications/:slug/sections — the table of contents. */
  publicationSections: (slug, { limit, cursor } = {}) =>
    `publications:sections:${slug}:${limit ?? ''}:${cursor ?? ''}`,

  /** GET /api/reviews?slug=… — approved reviews plus the rating summary. */
  reviews: (slug, { limit, cursor } = {}) => `reviews:${slug}:${limit ?? ''}:${cursor ?? ''}`,

  /** GET /api/media?mediaType=… — gallery / photography media. */
  media: ({ mediaType, limit, cursor } = {}) =>
    `media:${mediaType ?? 'all'}:${limit ?? ''}:${cursor ?? ''}`,
}

/** The shared prefix of each key group, for group invalidation. */
export const CACHE_GROUPS = {
  publications: 'publications:',
  reviews: 'reviews:',
  media: 'media:',
}

/**
 * Delete every entry whose key starts with `prefix` (one of CACHE_GROUPS).
 * Returns how many entries were removed.
 *
 * @param {string} prefix
 * @returns {number}
 */
export function invalidateByPrefix(prefix) {
  const keys = [...cache.keys()].filter((key) => key.startsWith(prefix))
  for (const key of keys) cache.delete(key)
  return keys.length
}
