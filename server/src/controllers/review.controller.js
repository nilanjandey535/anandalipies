import * as service from '../services/review.service.js'

/** GET /api/reviews?slug=…&limit=10&cursor=… — approved reviews + replies. */
export async function listReviews(req, res) {
  const { slug, limit, cursor } = req.query
  res.json(await service.listReviews(slug, { limit, cursor }))
}

/** POST /api/reviews — submit a review (pending, or live when the author writes it). */
export async function createReview(req, res) {
  const { publicationSlug, rating, quote, source, submissionKey } = req.body
  const result = await service.createReview({
    slug: publicationSlug,
    rating,
    quote,
    source,
    submissionKey,
    isAuthor: Boolean(req.admin),
  })
  res.status(201).json(result)
}

/** POST /api/reviews/:reviewId/replies — reply to an approved review (shown immediately). */
export async function createReply(req, res) {
  const { replyText, submissionKey } = req.body
  const result = await service.createReply(req.params.reviewId, {
    replyText,
    submissionKey,
    isAuthor: Boolean(req.admin),
  })
  res.status(201).json(result)
}
