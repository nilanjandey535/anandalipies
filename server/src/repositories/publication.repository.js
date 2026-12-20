import { query } from '../config/db.js'

/**
 * Column list shared by the list and detail queries.
 * `cover_key` comes from media_assets — the pre-existing table that stores the
 * Tigris storage location for each uploaded asset.
 */
const PUBLICATION_COLUMNS = `
  p.id,
  p.type,
  p.title,
  p.slug,
  p.language,
  p.publication_year,
  p.description,
  p.excerpt,
  p.reading_time_minutes,
  p.featured,
  p.status,
  p.collection,
  p.mood,
  p.format,
  p.work_status,
  p.poem_length,
  p.content_object_key,
  p.published_at,
  p.created_at,
  p.updated_at,
  m.object_key AS cover_key,
  (
    SELECT COALESCE(json_agg(g.name ORDER BY g.name), '[]'::json)
    FROM publication_genres pg
    JOIN genres g ON g.id = pg.genre_id
    WHERE pg.publication_id = p.id
  ) AS genre_names,
  (
    SELECT COUNT(*)::int
    FROM publication_sections ps
    WHERE ps.publication_id = p.id AND ps.status = 'published'
  ) AS section_count
`

const COVER_JOIN = 'LEFT JOIN media_assets m ON m.id = p.cover_media_id'

const ORDER_BY = {
  'publishedAt:desc': 'p.published_at DESC NULLS LAST, p.created_at DESC',
  'publishedAt:asc': 'p.published_at ASC NULLS LAST, p.created_at ASC',
}

/**
 * List published publications.
 *
 * @param {object} options
 * @param {boolean|undefined} options.featured  filter to featured items only
 * @param {number} options.limit
 * @param {number} options.offset
 * @param {string} options.sort                  key of ORDER_BY
 * @returns {Promise<{ rows: object[], total: number }>}
 */
export async function findPublished({ featured, limit, offset, sort }) {
  const params = []
  const where = ["p.status = 'published'"]

  if (typeof featured === 'boolean') {
    params.push(featured)
    where.push(`p.featured = $${params.length}`)
  }

  const whereSql = where.join(' AND ')
  const orderSql = ORDER_BY[sort] ?? ORDER_BY['publishedAt:desc']

  const dataParams = [...params, limit, offset]
  const dataSql = `
    SELECT ${PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE ${whereSql}
    ORDER BY ${orderSql}
    LIMIT $${dataParams.length - 1}
    OFFSET $${dataParams.length}
  `

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM publications p
    WHERE ${whereSql}
  `

  const [data, count] = await Promise.all([
    query(dataSql, dataParams),
    query(countSql, params),
  ])

  return { rows: data.rows, total: count.rows[0]?.total ?? 0 }
}

/**
 * Approved reader rating for one publication, used to rank the Featured
 * section. COUNT(rating) ignores reviews with no rating, and AVG ignores them
 * automatically — the same rule as the publication page summary.
 */
const RATING_JOIN = `
  LEFT JOIN LATERAL (
    SELECT
      ROUND(AVG(rv.rating)::numeric, 1)::float AS average_rating,
      COUNT(rv.rating)::int AS rating_count
    FROM reviews rv
    WHERE rv.publication_id = p.id
      AND rv.is_published = TRUE
  ) r ON TRUE
`

/**
 * The top `perType` published publications for each given type — the Featured
 * Publications section shows two cards per type.
 *
 * Ranking: best approved reader rating first, then the most recently updated.
 * A publication with no approved rating has a NULL average, so NULLS LAST lets
 * it fall through to the recency order instead of being buried behind a single
 * five-star review. The remaining keys keep the order deterministic when
 * several rows share a rating and an updated_at timestamp.
 *
 * Rows come back ordered by `type`; the service groups them for display.
 */
export async function findTopByType(types, perType) {
  const sql = `
    WITH ranked AS (
      SELECT
        p.id,
        r.average_rating,
        r.rating_count,
        ROW_NUMBER() OVER (
          PARTITION BY p.type
          ORDER BY
            r.average_rating DESC NULLS LAST,
            p.updated_at     DESC NULLS LAST,
            p.published_at   DESC NULLS LAST,
            p.created_at     DESC,
            p.id
        ) AS type_rank
      FROM publications p
      ${RATING_JOIN}
      WHERE p.status = 'published'
        AND p.type = ANY($1::text[])
    )
    SELECT ${PUBLICATION_COLUMNS}, ranked.average_rating, ranked.rating_count, ranked.type_rank
    FROM ranked
    JOIN publications p ON p.id = ranked.id
    ${COVER_JOIN}
    WHERE ranked.type_rank <= $2
    ORDER BY p.type, ranked.type_rank
  `
  const result = await query(sql, [types, perType])
  return result.rows
}

/**
 * Published publications of one type, newest first.
 *
 * @param {object} options
 * @param {string} options.type    poem | story | novel | article
 * @param {number} options.limit
 * @param {number} options.offset
 * @returns {Promise<{ rows: object[], total: number }>}
 */
export async function findPublishedByType({ type, limit, offset }) {
  const dataSql = `
    SELECT ${PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE p.status = 'published' AND p.type = $1
    ORDER BY p.published_at DESC NULLS LAST, p.created_at DESC
    LIMIT $2 OFFSET $3
  `
  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM publications p
    WHERE p.status = 'published' AND p.type = $1
  `

  const [data, count] = await Promise.all([
    query(dataSql, [type, limit, offset]),
    query(countSql, [type]),
  ])

  return { rows: data.rows, total: count.rows[0]?.total ?? 0 }
}

/**
 * Build a case-insensitive LIKE pattern for a user term, escaping the LIKE
 * wildcards (`\`, `%`, `_`) so they are matched literally.
 */
function likePattern(term) {
  return `%${String(term).replace(/[\\%_]/g, '\\$&')}%`
}

/**
 * Search published publications across title, description, excerpt, genre and
 * tag names. `title` is matched with ILIKE — the `idx_publications_title_trgm`
 * GIN index (pg_trgm) accelerates it; the other fields are small joins so a
 * plain ILIKE is fine (no trigram index required).
 *
 * Keyset (cursor) pagination over `(created_at, id)` keeps the result stable
 * while new rows are inserted between page requests.
 *
 * @param {object} options
 * @param {string} options.q                     the search term (>= 2 chars)
 * @param {number} options.limit
 * @param {{createdAt: string, id: string}|null} [options.cursor]  last row of the previous page
 * @returns {Promise<object[]>}
 */
export async function searchPublished({ q, limit, cursor }) {
  const params = [likePattern(q)]
  const where = [
    "p.status = 'published'",
    `(
      p.title ILIKE $1 ESCAPE '\\'
      OR p.description ILIKE $1 ESCAPE '\\'
      OR p.excerpt ILIKE $1 ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM publication_genres pg
        JOIN genres g ON g.id = pg.genre_id
        WHERE pg.publication_id = p.id AND g.name ILIKE $1 ESCAPE '\\'
      )
      OR EXISTS (
        SELECT 1 FROM publication_tags pt
        JOIN tags t ON t.id = pt.tag_id
        WHERE pt.publication_id = p.id AND t.name ILIKE $1 ESCAPE '\\'
      )
    )`,
  ]

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(p.created_at, p.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  params.push(limit)
  const sql = `
    SELECT ${PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE ${where.join(' AND ')}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/** Tag names attached to a publication, ordered by name. */
export async function findTagsByPublication(publicationId) {
  const sql = `
    SELECT t.id, t.name, t.slug
    FROM tags t
    JOIN publication_tags pt ON pt.tag_id = t.id
    WHERE pt.publication_id = $1
    ORDER BY t.name ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/** Characters linked to a story / novel, with their per-work role. */
export async function findCharactersByPublication(publicationId) {
  const sql = `
    SELECT c.id, c.name, c.description, pc.role
    FROM characters c
    JOIN publication_characters pc ON pc.character_id = c.id
    WHERE pc.publication_id = $1
    ORDER BY c.name ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/** Published chapters / sections of a publication, in reading order. */
export async function findPublishedSections(publicationId) {
  const sql = `
    SELECT id, section_type, title, position, status, content_object_key
    FROM publication_sections
    WHERE publication_id = $1 AND status = 'published'
    ORDER BY position ASC, created_at ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/**
 * One page of published chapters / sections in reading order, keyset-paginated
 * on `position` (ascending). Pass the previous page's last position as
 * `cursor`; pass `limit + 1` to detect whether a further page exists.
 *
 * @param {string} publicationId
 * @param {object} options
 * @param {number} options.limit
 * @param {number|null} [options.cursor]  last position of the previous page
 * @returns {Promise<object[]>}
 */
export async function findPublishedSectionPage(publicationId, { limit, cursor }) {
  const params = [publicationId]
  const where = ['publication_id = $1', "status = 'published'"]

  if (cursor != null) {
    params.push(cursor)
    where.push(`position > $${params.length}`)
  }

  params.push(limit)
  const sql = `
    SELECT id, title, position, published_at
    FROM publication_sections
    WHERE ${where.join(' AND ')}
    ORDER BY position ASC, created_at ASC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/** Fetch one published publication by its slug. */
export async function findPublishedBySlug(slug) {
  const sql = `
    SELECT ${PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE p.slug = $1
      AND p.status = 'published'
    LIMIT 1
  `
  const result = await query(sql, [slug])
  return result.rows[0] ?? null
}
