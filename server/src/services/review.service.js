import * as repository from '../repositories/review.repository.js'
import cache, { cacheKeys, CACHE_GROUPS, invalidateByPrefix } from './cache.service.js'
import { ApiError } from '../utils/ApiError.js'
import { AUTHOR_DISPLAY_NAME, reviewerNameFor } from '../utils/displayName.js'

/* ----------------------------- helpers ----------------------------- */

/**
 * Encode a `(created_at, id)` keyset position into an opaque cursor string.
 * Prefers the full-precision `created_at_cursor` text when the row carries it.
 */
function encodeCursor(row) {
  const createdAt =
    row.created_at_cursor ??
    (row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at)
  return Buffer.from(`${createdAt}|${row.id}`).toString('base64url')
}

/** Decode an opaque cursor back into its `(created_at, id)` position. */
function decodeCursor(cursor) {
  if (!cursor) return null
  try {
    const raw = Buffer.from(String(cursor), 'base64url').toString('utf8')
    const sep = raw.indexOf('|')
    if (sep === -1) return null
    const createdAt = raw.slice(0, sep)
    const id = raw.slice(sep + 1)
    if (!createdAt || !id) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

function toIso(value) {
  if (!value) return null
  return value instanceof Date ? value.toISOString() : value
}

/** Map a review_replies row into the reader-facing shape. */
function toReplyDto(row) {
  return {
    id: row.id,
    reviewerName: row.reviewer_name,
    replyText: row.reply_text,
    createdAt: toIso(row.created_at),
    isAuthor: row.reviewer_name === AUTHOR_DISPLAY_NAME,
  }
}

/** Map a reviews row (+ its approved replies) into the reader-facing shape. */
function toReviewDto(row, replies = []) {
  return {
    id: row.id,
    reviewerName: row.reviewer_name,
    rating: row.rating == null ? null : Number(row.rating),
    quote: row.quote,
    source: row.source,
    createdAt: toIso(row.created_at),
    isAuthor: row.reviewer_name === AUTHOR_DISPLAY_NAME,
    replies: replies.map(toReplyDto),
  }
}

/* --------------------------- reading --------------------------- */

/**
 * Approved reviews for a published publication, newest first.
 *
 * Only approved reviews (and their approved replies) are returned — pending
 * submissions stay hidden until the author approves them. The rating summary
 * (count + average) is included on the first page only, so "load more" does
 * not re-run the aggregate.
 *
 * The shaped payload is cached (5-minute TTL) per slug / page. Writers drop the
 * reviews group after a successful insert or moderation so the next reader sees
 * the new state at once.
 */
export async function listReviews(slug, { limit = 10, cursor } = {}) {
  const key = cacheKeys.reviews(slug, { limit, cursor })
  const cached = cache.get(key)
  if (cached) return cached

  const publicationId = await repository.findPublishedPublicationIdBySlug(slug)
  if (!publicationId) throw ApiError.notFound('Publication not found.')

  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.findApprovedReviews({
    publicationId,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const replyRows = await repository.findApprovedRepliesByReviewIds(pageRows.map((row) => row.id))
  const repliesByReview = new Map()
  for (const reply of replyRows) {
    const list = repliesByReview.get(reply.review_id) ?? []
    list.push(reply)
    repliesByReview.set(reply.review_id, list)
  }

  const reviews = pageRows.map((row) => toReviewDto(row, repliesByReview.get(row.id) ?? []))
  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  const payload = { reviews, nextCursor, hasMore, limit }
  if (!cursor) {
    const summary = await repository.ratingSummary(publicationId)
    payload.summary = { total: summary.total ?? 0, average: summary.average ?? null }
  }
  cache.set(key, payload)
  return payload
}

/* --------------------------- writing --------------------------- */

/**
 * Submit a review for a published publication.
 *
 * The display name is generated here and belongs to this submission only — or
 * fixed to "Author" when the site owner (`isAuthor`) is the one writing. The
 * client-supplied `submissionKey` guards against accidental duplicates: if a
 * review with the same key already exists it is returned unchanged rather than
 * inserted again (idempotent retry).
 *
 * Reader reviews are pending until approved; the author's own reviews go live
 * immediately.
 */
export async function createReview({ slug, rating, quote, source, submissionKey, isAuthor = false }) {
  const publicationId = await repository.findPublishedPublicationIdBySlug(slug)
  if (!publicationId) throw ApiError.notFound('Publication not found.')

  const existing = await repository.findReviewBySubmissionKey(submissionKey)
  if (existing) return { review: toReviewDto(existing), duplicate: true }

  const reviewerName = reviewerNameFor(isAuthor)
  try {
    const row = await repository.insertReview({
      publicationId,
      reviewerName,
      rating: rating ?? null,
      quote: quote ?? null,
      source: source ?? null,
      submissionKey,
      isPublished: isAuthor,
    })
    // Reader reviews stay pending (hidden), but the author's own go live now —
    // drop the cached list and rating summary so they appear immediately.
    if (isAuthor) invalidateByPrefix(CACHE_GROUPS.reviews)
    return { review: toReviewDto(row), duplicate: false }
  } catch (err) {
    // A concurrent retry can win the race on the UNIQUE submission_key.
    if (err?.code === '23505') {
      const raced = await repository.findReviewBySubmissionKey(submissionKey)
      if (raced) return { review: toReviewDto(raced), duplicate: true }
    }
    throw err
  }
}

/**
 * Reply to an approved review. Any reader may reply; each reply gets its own
 * random display name — or "Author" when the site owner (`isAuthor`) replies.
 * Replies are shown immediately; the author can hide or delete any of them
 * later from the admin dashboard.
 */
export async function createReply(reviewId, { replyText, submissionKey, isAuthor = false }) {
  const review = await repository.findApprovedReviewById(reviewId)
  if (!review) throw ApiError.notFound('Review not found.')

  const existing = await repository.findReplyBySubmissionKey(submissionKey)
  if (existing) return { reply: toReplyDto(existing), duplicate: true }

  const reviewerName = reviewerNameFor(isAuthor)
  try {
    const row = await repository.insertReply({
      reviewId,
      reviewerName,
      replyText,
      submissionKey,
      isPublished: true,
    })
    // Replies are shown at once, so drop the cached reviews group.
    invalidateByPrefix(CACHE_GROUPS.reviews)
    return { reply: toReplyDto(row), duplicate: false }
  } catch (err) {
    if (err?.code === '23505') {
      const raced = await repository.findReplyBySubmissionKey(submissionKey)
      if (raced) return { reply: toReplyDto(raced), duplicate: true }
    }
    throw err
  }
}
