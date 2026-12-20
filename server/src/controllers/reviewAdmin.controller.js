import * as service from '../services/reviewAdmin.service.js'

/** GET /api/admin/reviews — every review (any status), newest first. */
export async function listReviews(req, res) {
  const { status, type, publicationId, limit, cursor } = req.query
  res.json(await service.listReviews({ status, type, publicationId, limit, cursor }))
}

/** GET /api/admin/review-replies — replies (any status), newest first. */
export async function listReplies(req, res) {
  const { status, publicationId, limit, cursor } = req.query
  res.json(await service.listReplies({ status, publicationId, limit, cursor }))
}

/** PATCH /api/admin/reviews/:id — approve or hide a review. */
export async function updateReview(req, res) {
  const { isPublished } = req.body
  res.json(await service.setReviewPublished(req.params.id, isPublished))
}

/** DELETE /api/admin/reviews/:id — delete a review (replies cascade). */
export async function deleteReview(req, res) {
  res.json(await service.deleteReview(req.params.id))
}

/** PATCH /api/admin/review-replies/:id — approve or hide a reply. */
export async function updateReply(req, res) {
  const { isPublished } = req.body
  res.json(await service.setReplyPublished(req.params.id, isPublished))
}

/** POST /api/admin/reviews/:id/replies — author reply (signed "Author", published). */
export async function createReply(req, res) {
  const { replyText } = req.body
  res.status(201).json(await service.createAuthorReply(req.params.id, { replyText }))
}

/** DELETE /api/admin/review-replies/:id — delete a reply. */
export async function deleteReply(req, res) {
  res.json(await service.deleteReply(req.params.id))
}
