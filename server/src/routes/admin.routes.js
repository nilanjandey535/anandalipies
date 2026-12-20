import { Router } from 'express'
import { z } from 'zod'

import * as authController from '../controllers/adminAuth.controller.js'
import * as dashboardController from '../controllers/adminDashboard.controller.js'
import * as emailChangeController from '../controllers/emailChange.controller.js'
import * as mediaController from '../controllers/adminMedia.controller.js'
import * as passwordResetController from '../controllers/passwordReset.controller.js'
import * as publicationController from '../controllers/publicationAdmin.controller.js'
import * as reviewController from '../controllers/reviewAdmin.controller.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { loginLimiter, passwordResetLimiter } from '../middlewares/rateLimit.js'
import { requireAdmin } from '../middlewares/requireAdmin.js'
import { uploadSingleImage } from '../middlewares/upload.js'
import { validate } from '../middlewares/validate.js'

const router = Router()

const loginSchema = z.object({
  email: z.string().trim().email('A valid email is required').max(255),
  password: z.string().min(1, 'Password is required').max(200),
})

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(200),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(200),
})

/* Forgot-password — request a code, then verify it and set a new one. The
   recipient address is fixed in the EmailJS template; none is submitted here. */
const resetPasswordSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, 'A 6-digit OTP is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(200),
})

/* Change email — confirm the current password, verify a code sent to the new
   address, then update. Both steps run behind an active session. */
const emailChangeRequestSchema = z.object({
  newEmail: z.string().trim().email('A valid email is required').max(255),
  currentPassword: z.string().min(1, 'Current password is required').max(200),
})

const emailChangeConfirmSchema = z.object({
  newEmail: z.string().trim().email('A valid email is required').max(255),
  otp: z.string().trim().regex(/^\d{6}$/, 'A 6-digit OTP is required'),
})

/* A Plate document is either a Slate value (array of nodes) or {children:[…]}. */
const plateContentSchema = z.union([
  z.array(z.unknown()).min(1),
  z.object({ children: z.array(z.unknown()).min(1) }).passthrough(),
])

const publicationCreateSchema = z.object({
  type: z.enum(['poem', 'story', 'novel', 'article']),
  title: z.string().trim().min(1, 'Title is required').max(255),
  language: z.string().trim().min(1, 'Language is required').max(30),
  genres: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  excerpt: z.string().trim().max(2000).nullish(),
  description: z.string().trim().max(20000).nullish(),
  publicationYear: z.preprocess(
    (value) => (value === '' || value === undefined ? null : value),
    z.coerce.number().int().min(1).max(9999).nullable()
  ),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  featured: z.boolean().optional(),
  coverMediaId: z.string().uuid('A valid cover media id is required').nullish(),
  workStatus: z.enum(['ongoing', 'completed']).optional(),
  poemLength: z.enum(['short', 'long']).optional(),
  format: z.enum(['critique', 'essay', 'memoir', 'interview']).optional(),
  readingTimeMinutes: z.enum(['within_5_min', '5_to_10_min', '10_to_15_min', 'over_15_min']).optional(),
  content: plateContentSchema.optional(),
})

const publicationListQuerySchema = z.object({
  type: z.enum(['poem', 'story', 'novel', 'article']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().trim().min(1).optional(),
})

/* Quick Search — the term must be at least 2 characters. */
const publicationSearchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Search for at least 2 characters').max(100),
  type: z.enum(['poem', 'story', 'novel', 'article']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().trim().min(1).optional(),
})

/* Detail update — every field is optional. Sending `content` replaces the
   stored document; omitting it leaves the current content untouched. */
const optionalYear = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.coerce.number().int().min(1).max(9999).nullable()
)

const publicationUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255).optional(),
  language: z.string().trim().min(1, 'Language is required').max(30).optional(),
  genres: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  excerpt: z.string().trim().max(2000).nullish(),
  description: z.string().trim().max(20000).nullish(),
  publicationYear: optionalYear.optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  featured: z.boolean().optional(),
  coverMediaId: z.string().uuid('A valid cover media id is required').nullish(),
  collection: z.string().trim().max(150).nullish(),
  mood: z.string().trim().max(100).nullish(),
  format: z.enum(['critique', 'essay', 'memoir', 'interview']).nullish(),
  readingTimeMinutes: z.enum(['within_5_min', '5_to_10_min', '10_to_15_min', 'over_15_min']).nullish(),
  workStatus: z.enum(['ongoing', 'completed']).optional(),
  poemLength: z.enum(['short', 'long']).nullish(),
  content: plateContentSchema.optional(),
})

/* Name and description are both optional — a blank character row is allowed. */
const charactersBodySchema = z.object({
  characters: z
    .array(
      z.object({
        id: z.string().uuid().nullish(),
        name: z.string().trim().max(150).nullish(),
        description: z.string().trim().max(2000).nullish(),
        role: z.string().trim().max(100).nullish(),
      })
    )
    .max(100)
    .default([]),
})

const nameSchema = z.object({ name: z.string().trim().min(1, 'Name is required').max(100) })
const idParamSchema = z.object({ id: z.string().uuid('A valid publication id is required') })

/* Chapters (novels) / sections (articles). `position` is the number on screen. */
const sectionIdParamSchema = z.object({
  id: z.string().uuid('A valid publication id is required'),
  sectionId: z.string().uuid('A valid chapter / section id is required'),
})

const optionalPosition = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  z.coerce.number().int().min(1, 'Number must be at least 1').max(100000).optional()
)

const sectionCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  position: optionalPosition,
  status: z.enum(['draft', 'published']).default('draft'),
  content: plateContentSchema.optional(),
})

const sectionUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255).optional(),
  position: optionalPosition,
  status: z.enum(['draft', 'published']).optional(),
  content: plateContentSchema.optional(),
})

/* Reviews — moderation of reader reviews and replies. */
const adminReviewListQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'published']).default('all'),
  type: z.enum(['poem', 'story', 'novel', 'article']).optional(),
  publicationId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().trim().min(1).optional(),
})

const adminReplyListQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'published']).default('all'),
  publicationId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().trim().min(1).optional(),
})

const publishToggleSchema = z.object({ isPublished: z.boolean() })

/* Author reply — the site owner replies to a review (signed "Author"). */
const authorReplySchema = z.object({
  replyText: z.string().trim().min(1, 'Please write a reply').max(2000),
})

/* Public admin endpoints — the only ones reachable without a session. */
router.post(
  '/auth/login',
  loginLimiter,
  validate(loginSchema, 'body'),
  asyncHandler(authController.login)
)
router.post('/auth/logout', asyncHandler(authController.logout))

/* Forgot password — public. Request an OTP, then reset with it. The recipient
   address is fixed in the EmailJS template; none is submitted here. */
router.post(
  '/auth/forgot-password',
  passwordResetLimiter,
  asyncHandler(passwordResetController.forgotPassword)
)
router.post(
  '/auth/reset-password',
  passwordResetLimiter,
  validate(resetPasswordSchema, 'body'),
  asyncHandler(passwordResetController.resetPassword)
)

/* Protected admin endpoints — require a valid server-side session. */
router.get('/auth/me', requireAdmin, asyncHandler(authController.me))
router.patch(
  '/auth/password',
  requireAdmin,
  validate(passwordChangeSchema, 'body'),
  asyncHandler(authController.changePassword)
)

/* Change email — send a code to the new address, then confirm it. */
router.post(
  '/auth/email/request',
  requireAdmin,
  passwordResetLimiter,
  validate(emailChangeRequestSchema, 'body'),
  asyncHandler(emailChangeController.requestEmailChange)
)
router.post(
  '/auth/email/confirm',
  requireAdmin,
  validate(emailChangeConfirmSchema, 'body'),
  asyncHandler(emailChangeController.confirmEmailChange)
)
router.get('/dashboard/overview', requireAdmin, asyncHandler(dashboardController.getOverview))

// Purge expired / idle / revoked admin sessions (same logic as the cleanup job).
router.post('/sessions/cleanup', requireAdmin, asyncHandler(authController.cleanupSessions))

/* Publications — authoring. The document (Plate JSON) is stored in the Tigris
   private bucket; only its object key lives in publications.content_object_key. */
router.get(
  '/publications',
  requireAdmin,
  validate(publicationListQuerySchema, 'query'),
  asyncHandler(publicationController.listPublications)
)

// Quick Search — every publication (any status), across all types.
router.get(
  '/publications/search',
  requireAdmin,
  validate(publicationSearchQuerySchema, 'query'),
  asyncHandler(publicationController.searchPublications)
)
router.post(
  '/publications',
  requireAdmin,
  validate(publicationCreateSchema, 'body'),
  asyncHandler(publicationController.createPublication)
)

// Update a publication's details (content is never touched here).
router.patch(
  '/publications/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(publicationUpdateSchema, 'body'),
  asyncHandler(publicationController.updatePublication)
)

// Characters — available for stories and novels only.
router.get(
  '/publications/:id/characters',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(publicationController.listCharacters)
)
router.put(
  '/publications/:id/characters',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(charactersBodySchema, 'body'),
  asyncHandler(publicationController.saveCharacters)
)

// Delete an entire publication (its content, genres, tags and characters).
router.delete(
  '/publications/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(publicationController.deletePublication)
)

// Upload a publication cover image (stored as media_type 'cover').
router.post(
  '/publications/cover',
  requireAdmin,
  uploadSingleImage,
  asyncHandler(publicationController.uploadCoverImage)
)
router.get(
  '/publications/:id/content',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(publicationController.getPublicationContent)
)

/* Chapters (novels) / sections (articles). Each holds its own document in the
   private bucket; title → title, number → position. */
router.get(
  '/publications/:id/sections',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(publicationController.listSections)
)
router.post(
  '/publications/:id/sections',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(sectionCreateSchema, 'body'),
  asyncHandler(publicationController.createSection)
)
router.get(
  '/publications/:id/sections/:sectionId/content',
  requireAdmin,
  validate(sectionIdParamSchema, 'params'),
  asyncHandler(publicationController.getSectionContent)
)
router.patch(
  '/publications/:id/sections/:sectionId',
  requireAdmin,
  validate(sectionIdParamSchema, 'params'),
  validate(sectionUpdateSchema, 'body'),
  asyncHandler(publicationController.updateSection)
)
router.delete(
  '/publications/:id/sections/:sectionId',
  requireAdmin,
  validate(sectionIdParamSchema, 'params'),
  asyncHandler(publicationController.deleteSection)
)

/* Genres & tags — created on demand while authoring a publication. */
router.get('/genres', requireAdmin, asyncHandler(publicationController.listGenres))
router.post('/genres', requireAdmin, validate(nameSchema, 'body'), asyncHandler(publicationController.createGenre))
router.get('/tags', requireAdmin, asyncHandler(publicationController.listTags))
router.post('/tags', requireAdmin, validate(nameSchema, 'body'), asyncHandler(publicationController.createTag))

// Upload an image into the home gallery (always stored as media_type 'home_gallery').
router.post(
  '/media',
  requireAdmin,
  uploadSingleImage,
  asyncHandler(mediaController.uploadGalleryImage)
)

// Delete a media asset — removes its media_assets row. The stored file is left in the bucket.
router.delete(
  '/media/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(mediaController.deleteGalleryImage)
)

/* Reviews — moderate reader reviews and their replies (approve / hide / delete). */
router.get(
  '/reviews',
  requireAdmin,
  validate(adminReviewListQuerySchema, 'query'),
  asyncHandler(reviewController.listReviews)
)
router.get(
  '/review-replies',
  requireAdmin,
  validate(adminReplyListQuerySchema, 'query'),
  asyncHandler(reviewController.listReplies)
)
router.patch(
  '/reviews/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(publishToggleSchema, 'body'),
  asyncHandler(reviewController.updateReview)
)
router.delete(
  '/reviews/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(reviewController.deleteReview)
)
// Reply to a review as the site owner — signed "Author", published immediately.
router.post(
  '/reviews/:id/replies',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(authorReplySchema, 'body'),
  asyncHandler(reviewController.createReply)
)
router.patch(
  '/review-replies/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  validate(publishToggleSchema, 'body'),
  asyncHandler(reviewController.updateReply)
)
router.delete(
  '/review-replies/:id',
  requireAdmin,
  validate(idParamSchema, 'params'),
  asyncHandler(reviewController.deleteReply)
)

export default router
