import { query } from '../config/db.js'

/**
 * Reader-facing review queries.
 *
 * Every read here returns only approved rows (`is_published = TRUE`); drafts
 * stay invisible until the author approves them from the admin dashboard.
 */

const REVIEW_COLUMNS = `
  id,
  publication_id,
  reviewer_name,
  rating,
  quote,
  source,
  created_at,
  is_published
`

const REPLY_COLUMNS = `
  id,
  review_id,
  reviewer_name,
  reply_text,
  created_at,
  is_published
`

/** Id of a published publication by slug — null when missing or not live. */
export async function findPublishedPublicationIdBySlug(slug) {
  const result = await query(
    `SELECT id FROM publications WHERE slug = $1 AND status = 'published' LIMIT 1`,
    [slug]
  )
  return result.rows[0]?.id ?? null
}

/** An approved review by id — readers may only reply to these. */
export async function findApprovedReviewById(reviewId) {
  const result = await query(
    `SELECT id, publication_id FROM reviews WHERE id = $1 AND is_published = TRUE LIMIT 1`,
    [reviewId]
  )
  return result.rows[0] ?? null
}

/**
 * Approved reviews for a publication, newest first.
 *
 * Keyset (cursor) pagination over `(created_at, id)`; `created_at_cursor`
 * carries the full-precision text of `created_at` so the cursor never loses
 * microseconds (a JS Date keeps milliseconds only).
 */
export async function findApprovedReviews({ publicationId, limit, cursor }) {
  const params = [publicationId]
  const where = ['publication_id = $1', 'is_published = TRUE']

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  params.push(limit)
  const sql = `
    SELECT ${REVIEW_COLUMNS}, created_at::text AS created_at_cursor
    FROM reviews
    WHERE ${where.join(' AND ')}
    ORDER BY created_at DESC, id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/**
 * Average rating + number of approved ratings for a publication.
 * Uses COUNT(rating) so reviews without a rating never inflate the count,
 * and AVG ignores them automatically.
 */
export async function ratingSummary(publicationId) {
  const result = await query(
    `SELECT
       COUNT(rating)::int AS total,
       ROUND(AVG(rating)::numeric, 1)::float AS average
     FROM reviews
     WHERE publication_id = $1 AND is_published = TRUE`,
    [publicationId]
  )
  return result.rows[0] ?? { total: 0, average: null }
}

/** Approved replies for a set of reviews — one query, oldest first. */
export async function findApprovedRepliesByReviewIds(reviewIds) {
  if (!reviewIds.length) return []
  const result = await query(
    `SELECT ${REPLY_COLUMNS}
     FROM review_replies
     WHERE review_id = ANY($1::uuid[]) AND is_published = TRUE
     ORDER BY created_at ASC, id ASC`,
    [reviewIds]
  )
  return result.rows
}

/** Look up a review by its per-submission key (duplicate guard). */
export async function findReviewBySubmissionKey(submissionKey) {
  const result = await query(
    `SELECT ${REVIEW_COLUMNS} FROM reviews WHERE submission_key = $1 LIMIT 1`,
    [submissionKey]
  )
  return result.rows[0] ?? null
}

/** Look up a reply by its per-submission key (duplicate guard). */
export async function findReplyBySubmissionKey(submissionKey) {
  const result = await query(
    `SELECT ${REPLY_COLUMNS} FROM review_replies WHERE submission_key = $1 LIMIT 1`,
    [submissionKey]
  )
  return result.rows[0] ?? null
}

/** Insert a new review. `isPublished` false keeps it pending until approved. */
export async function insertReview({
  publicationId,
  reviewerName,
  rating,
  quote,
  source,
  submissionKey,
  isPublished = false,
}) {
  const result = await query(
    `INSERT INTO reviews (publication_id, reviewer_name, rating, quote, source, submission_key, is_published)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${REVIEW_COLUMNS}, created_at::text AS created_at_cursor`,
    [publicationId, reviewerName, rating, quote, source, submissionKey, isPublished]
  )
  return result.rows[0]
}

/** Insert a new reply. Replies are shown immediately unless `isPublished` is false. */
export async function insertReply({
  reviewId,
  reviewerName,
  replyText,
  submissionKey,
  isPublished = true,
}) {
  const result = await query(
    `INSERT INTO review_replies (review_id, reviewer_name, reply_text, submission_key, is_published)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${REPLY_COLUMNS}`,
    [reviewId, reviewerName, replyText, submissionKey, isPublished]
  )
  return result.rows[0]
}
