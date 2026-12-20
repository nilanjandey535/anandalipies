import { Router } from 'express'
import { z } from 'zod'

import * as controller from '../controllers/review.controller.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { optionalAdmin } from '../middlewares/optionalAdmin.js'
import { reviewLimiter } from '../middlewares/rateLimit.js'
import { validate } from '../middlewares/validate.js'

const router = Router()

/* Rating is a half-step value between 1.0 and 5.0 (e.g. 3.5). */
const ratingSchema = z.coerce
  .number()
  .min(1, 'Rating must be at least 1.0')
  .max(5, 'Rating must be at most 5.0')
  .refine((value) => Number.isInteger(value * 2), 'Rating must be in steps of 0.5')

const listQuerySchema = z.object({
  slug: z.string().trim().min(1, 'A publication slug is required').max(280),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: z.string().trim().min(1).optional(),
})

/* A review needs a rating, a written review, or both — never neither. */
const createReviewSchema = z
  .object({
    publicationSlug: z.string().trim().min(1, 'A publication slug is required').max(280),
    rating: ratingSchema.nullish(),
    quote: z.string().trim().max(4000).nullish(),
    source: z.string().trim().max(255).nullish(),
    submissionKey: z.string().uuid('A valid submission key is required'),
  })
  .refine(
    (data) => data.rating != null || (typeof data.quote === 'string' && data.quote.length >= 3),
    { message: 'Add a rating or write at least a few words.', path: ['quote'] }
  )

const reviewIdParamSchema = z.object({
  reviewId: z.string().uuid('A valid review id is required'),
})

const createReplySchema = z.object({
  replyText: z.string().trim().min(1, 'Please write a reply').max(2000),
  submissionKey: z.string().uuid('A valid submission key is required'),
})

// GET /api/reviews?slug=…&limit=10&cursor=…  — approved reviews (+ replies)
router.get('/', validate(listQuerySchema, 'query'), asyncHandler(controller.listReviews))

// POST /api/reviews — submit a review (pending, or live when the author writes it)
router.post(
  '/',
  reviewLimiter,
  validate(createReviewSchema, 'body'),
  optionalAdmin,
  asyncHandler(controller.createReview)
)

// POST /api/reviews/:reviewId/replies — reply to an approved review (shown immediately)
router.post(
  '/:reviewId/replies',
  reviewLimiter,
  validate(reviewIdParamSchema, 'params'),
  validate(createReplySchema, 'body'),
  optionalAdmin,
  asyncHandler(controller.createReply)
)

export default router
