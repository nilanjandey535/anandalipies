import { randomUUID } from 'node:crypto'

import * as repository from '../repositories/reviewAdmin.repository.js'
import { CACHE_GROUPS, invalidateByPrefix } from './cache.service.js'
import { ApiError } from '../utils/ApiError.js'
import { AUTHOR_DISPLAY_NAME } from '../utils/displayName.js'

/* ----------------------------- helpers ----------------------------- */

function encodeCursor(row) {
  const createdAt =
    row.created_at_cursor ??
    (row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at)
  return Buffer.from(`${createdAt}|${row.id}`).toString('base64url')
}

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

function toAdminReplyDto(row) {
  return {
    id: row.id,
    reviewId: row.review_id,
    reviewerName: row.reviewer_name,
    replyText: row.reply_text,
    isPublished: row.is_published,
    isAuthor: row.reviewer_name === AUTHOR_DISPLAY_NAME,
    createdAt: toIso(row.created_at),
  }
}

/** Map a joined review row (+ its replies) into the admin-facing shape. */
function toAdminReviewDto(row, replies = []) {
  return {
    id: row.id,
    publicationId: row.publication_id,
    publicationTitle: row.publication_title,
    publicationSlug: row.publication_slug,
    publicationType: row.publication_type,
    reviewerName: row.reviewer_name,
    rating: row.rating == null ? null : Number(row.rating),
    quote: row.quote,
    source: row.source,
    isPublished: row.is_published,
    isAuthor: row.reviewer_name === AUTHOR_DISPLAY_NAME,
    createdAt: toIso(row.created_at),
    replies: replies.map(toAdminReplyDto),
  }
}

/* --------------------------- reviews --------------------------- */

/**
 * List reviews (any status) for the dashboard, newest first, optionally
 * filtered by approval state, publication type and/or a single publication.
 * Each review carries its replies (also in any state) so the author can
 * moderate them in place.
 */
export async function listReviews({ status = 'all', type, publicationId, limit = 20, cursor } = {}) {
  const rows = await repository.listReviews({
    status,
    type,
    publicationId,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const replyRows = await repository.findRepliesByReviewIds(pageRows.map((row) => row.id))
  const repliesByReview = new Map()
  for (const reply of replyRows) {
    const list = repliesByReview.get(reply.review_id) ?? []
    list.push(reply)
    repliesByReview.set(reply.review_id, list)
  }

  const reviews = pageRows.map((row) => toAdminReviewDto(row, repliesByReview.get(row.id) ?? []))
  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  return { reviews, nextCursor, hasMore, limit }
}

/**
 * Flat, cursor-paginated list of a publication's replies (any status), newest
 * first. Used by the per-publication moderation page, which pages reviews and
 * replies independently.
 */
export async function listReplies({ publicationId, status = 'all', limit = 20, cursor } = {}) {
  const rows = await repository.listReplies({
    publicationId,
    status,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const replies = pageRows.map(toAdminReplyDto)
  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  return { replies, nextCursor, hasMore, limit }
}

/** Approve (true) or hide (false) one review. Idempotent. */
export async function setReviewPublished(id, isPublished) {
  const row = await repository.setReviewPublished(id, isPublished)
  if (!row) throw ApiError.notFound('Review not found.')
  // Approval changes both the public review list and the rating summary.
  invalidateByPrefix(CACHE_GROUPS.reviews)
  return { id: row.id, isPublished: row.is_published }
}

/** Delete one review; its replies cascade. */
export async function deleteReview(id) {
  const existing = await repository.findReviewById(id)
  if (!existing) throw ApiError.notFound('Review not found.')
  await repository.deleteReview(id)
  // A removed review disappears from the public list and the summary.
  invalidateByPrefix(CACHE_GROUPS.reviews)
  return { id }
}

/* --------------------------- replies --------------------------- */

/**
 * Post an author reply to a review (any status — including pending ones).
 * The reply is signed "Author", published immediately (no approval step) and
 * can later be hidden or deleted like any other reply.
 */
export async function createAuthorReply(reviewId, { replyText } = {}) {
  const review = await repository.findReviewById(reviewId)
  if (!review) throw ApiError.notFound('Review not found.')

  const row = await repository.insertAuthorReply({
    reviewId,
    reviewerName: AUTHOR_DISPLAY_NAME,
    replyText,
    submissionKey: randomUUID(),
  })
  // A new reply can appear on the public review once its review is approved.
  invalidateByPrefix(CACHE_GROUPS.reviews)
  return { reply: toAdminReplyDto(row) }
}

/** Approve (true) or hide (false) one reply. Idempotent. */
export async function setReplyPublished(id, isPublished) {
  const row = await repository.setReplyPublished(id, isPublished)
  if (!row) throw ApiError.notFound('Reply not found.')
  // Seeing or hiding a reply changes the public review thread.
  invalidateByPrefix(CACHE_GROUPS.reviews)
  return { id: row.id, isPublished: row.is_published }
}

/** Delete one reply. */
export async function deleteReply(id) {
  const existing = await repository.findReplyById(id)
  if (!existing) throw ApiError.notFound('Reply not found.')
  await repository.deleteReply(id)
  // A removed reply changes the public review thread.
  invalidateByPrefix(CACHE_GROUPS.reviews)
  return { id }
}
