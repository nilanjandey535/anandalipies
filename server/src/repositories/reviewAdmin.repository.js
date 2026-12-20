import { query } from '../config/db.js'

/**
 * Admin review queries.
 *
 * Unlike the reader repository these return rows in every state — the author
 * needs to see pending, approved and hidden reviews (and their replies) so they
 * can approve, hide or delete them.
 */

const ADMIN_REVIEW_COLUMNS = `
  r.id,
  r.publication_id,
  r.reviewer_name,
  r.rating,
  r.quote,
  r.source,
  r.created_at,
  r.is_published,
  p.title AS publication_title,
  p.slug AS publication_slug,
  p.type AS publication_type
`

const ADMIN_REPLY_COLUMNS = `
  id,
  review_id,
  reviewer_name,
  reply_text,
  created_at,
  is_published
`

/* Table-qualified reply columns for queries that join `reviews` (avoids the
   ambiguous `id` / `created_at` between the two tables). */
const ADMIN_REPLY_JOIN_COLUMNS = `
  rr.id,
  rr.review_id,
  rr.reviewer_name,
  rr.reply_text,
  rr.created_at,
  rr.is_published
`

/**
 * List reviews (any status) newest first, optionally filtered by approval
 * state, publication type and/or a single publication.
 *
 * Keyset (cursor) pagination over `(r.created_at, r.id)`.
 *
 * @param {object} options
 * @param {'all'|'pending'|'published'} options.status
 * @param {string|undefined} options.type   poem | story | novel | article
 * @param {string|undefined} options.publicationId  restrict to one publication
 * @param {number} options.limit
 * @param {{createdAt: string, id: string}|null} [options.cursor]
 */
export async function listReviews({ status = 'all', type, publicationId, limit, cursor }) {
  const params = []
  const where = []

  if (status === 'pending') where.push('r.is_published = FALSE')
  else if (status === 'published') where.push('r.is_published = TRUE')

  if (type) {
    params.push(type)
    where.push(`p.type = $${params.length}`)
  }

  if (publicationId) {
    params.push(publicationId)
    where.push(`r.publication_id = $${params.length}`)
  }

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(r.created_at, r.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  params.push(limit)

  const sql = `
    SELECT ${ADMIN_REVIEW_COLUMNS}, r.created_at::text AS created_at_cursor
    FROM reviews r
    JOIN publications p ON p.id = r.publication_id
    ${whereSql}
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/**
 * List replies (any status) newest first, optionally restricted to a single
 * publication's reviews.
 *
 * Keyset (cursor) pagination over `(rr.created_at, rr.id)`.
 *
 * @param {object} options
 * @param {string|undefined} options.publicationId  restrict to one publication
 * @param {'all'|'pending'|'published'} options.status
 * @param {number} options.limit
 * @param {{createdAt: string, id: string}|null} [options.cursor]
 */
export async function listReplies({ publicationId, status = 'all', limit, cursor }) {
  const params = []
  const where = []

  if (status === 'pending') where.push('rr.is_published = FALSE')
  else if (status === 'published') where.push('rr.is_published = TRUE')

  if (publicationId) {
    params.push(publicationId)
    where.push(`r.publication_id = $${params.length}`)
  }

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(rr.created_at, rr.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  params.push(limit)

  const sql = `
    SELECT ${ADMIN_REPLY_JOIN_COLUMNS}, rr.created_at::text AS created_at_cursor
    FROM review_replies rr
    JOIN reviews r ON r.id = rr.review_id
    ${whereSql}
    ORDER BY rr.created_at DESC, rr.id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/** Every reply (any status) for a set of reviews — one query. */
export async function findRepliesByReviewIds(reviewIds) {
  if (!reviewIds.length) return []
  const result = await query(
    `SELECT ${ADMIN_REPLY_COLUMNS}
     FROM review_replies
     WHERE review_id = ANY($1::uuid[])
     ORDER BY created_at ASC, id ASC`,
    [reviewIds]
  )
  return result.rows
}

/** A single review row (any status), joined with its publication. */
export async function findReviewById(id) {
  const result = await query(
    `SELECT ${ADMIN_REVIEW_COLUMNS}
     FROM reviews r
     JOIN publications p ON p.id = r.publication_id
     WHERE r.id = $1
     LIMIT 1`,
    [id]
  )
  return result.rows[0] ?? null
}

/** Approve / hide one review. Returns the updated row (any status). */
export async function setReviewPublished(id, isPublished) {
  const result = await query(
    `UPDATE reviews SET is_published = $2 WHERE id = $1
     RETURNING id, publication_id, reviewer_name, rating, quote, source, created_at, is_published`,
    [id, isPublished]
  )
  return result.rows[0] ?? null
}

/** Delete one review (its replies cascade via the foreign key). */
export async function deleteReview(id) {
  await query('DELETE FROM reviews WHERE id = $1', [id])
}

/** A single reply row (any status). */
export async function findReplyById(id) {
  const result = await query(
    `SELECT ${ADMIN_REPLY_COLUMNS} FROM review_replies WHERE id = $1 LIMIT 1`,
    [id]
  )
  return result.rows[0] ?? null
}

/** Insert an author reply — always published (no approval step). */
export async function insertAuthorReply({ reviewId, reviewerName, replyText, submissionKey }) {
  const result = await query(
    `INSERT INTO review_replies (review_id, reviewer_name, reply_text, submission_key, is_published)
     VALUES ($1, $2, $3, $4, TRUE)
     RETURNING ${ADMIN_REPLY_COLUMNS}`,
    [reviewId, reviewerName, replyText, submissionKey]
  )
  return result.rows[0] ?? null
}

/** Approve / hide one reply. */
export async function setReplyPublished(id, isPublished) {
  const result = await query(
    `UPDATE review_replies SET is_published = $2, updated_at = NOW() WHERE id = $1
     RETURNING id, review_id, reviewer_name, reply_text, created_at, is_published`,
    [id, isPublished]
  )
  return result.rows[0] ?? null
}

/** Delete one reply. */
export async function deleteReply(id) {
  await query('DELETE FROM review_replies WHERE id = $1', [id])
}
