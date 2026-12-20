import { query } from '../config/db.js'

/** Column list returned to callers — matches the media_assets table. */
const MEDIA_COLUMNS = `
  id,
  object_key,
  original_filename,
  mime_type,
  size_bytes,
  media_type,
  alt_text,
  description,
  width,
  height,
  created_at
`

/**
 * Insert a new media asset row.
 * Only the relative Tigris object key is stored — never a full delivery URL.
 *
 * @param {object} asset
 * @param {string} asset.objectKey
 * @param {string|null} asset.originalFilename
 * @param {string} asset.mimeType
 * @param {number} asset.sizeBytes
 * @param {string} asset.mediaType
 * @param {string|null} asset.altText
 * @param {string|null} asset.description
 * @param {number} asset.width
 * @param {number} asset.height
 * @returns {Promise<object>} the inserted row
 */
export async function insert(asset) {
  const sql = `
    INSERT INTO media_assets (
      object_key,
      original_filename,
      mime_type,
      size_bytes,
      media_type,
      alt_text,
      description,
      width,
      height
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING ${MEDIA_COLUMNS}
  `

  const params = [
    asset.objectKey,
    asset.originalFilename,
    asset.mimeType,
    asset.sizeBytes,
    asset.mediaType,
    asset.altText,
    asset.description,
    asset.width,
    asset.height,
  ]

  const result = await query(sql, params)
  return result.rows[0]
}

/** Fetch a single media asset by id. */
export async function findById(id) {
  const sql = `SELECT ${MEDIA_COLUMNS} FROM media_assets WHERE id = $1 LIMIT 1`
  const result = await query(sql, [id])
  return result.rows[0] ?? null
}

/** Delete a media asset row by id (used when replacing a cover). */
export async function deleteById(id) {
  await query('DELETE FROM media_assets WHERE id = $1', [id])
}

/** How many publications currently use this asset as their cover. */
export async function countCoverReferences(mediaId) {
  const result = await query(
    'SELECT COUNT(*)::int AS total FROM publications WHERE cover_media_id = $1',
    [mediaId]
  )
  return result.rows[0]?.total ?? 0
}

/**
 * List media assets, newest first, optionally filtered by media type.
 *
 * Uses keyset (cursor) pagination over the sort key `(created_at, id)` so the
 * result stays stable even when new rows are inserted between page requests.
 *
 * The response also carries `created_at_cursor`, the exact microsecond-precision
 * text of `created_at`, so the keyset cursor does not lose precision (a JS Date
 * only keeps milliseconds, which would skip rows sharing the same millisecond).
 *
 * @param {object} options
 * @param {string|undefined} options.mediaType  cover | gallery | home_gallery | author | general
 * @param {number} options.limit                max rows to return
 * @param {{createdAt: string, id: string}|null} [options.cursor]  last row of the previous page
 * @returns {Promise<object[]>}
 */
export async function findMany({ mediaType, limit, cursor } = {}) {
  const params = []
  const where = []

  if (mediaType) {
    params.push(mediaType)
    where.push(`media_type = $${params.length}`)
  }

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

  params.push(limit)
  const sql = `
    SELECT ${MEDIA_COLUMNS}, created_at::text AS created_at_cursor
    FROM media_assets
    ${whereSql}
    ORDER BY created_at DESC, id DESC
    LIMIT $${params.length}
  `

  const result = await query(sql, params)
  return result.rows
}
