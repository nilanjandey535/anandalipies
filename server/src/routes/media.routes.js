import { Router } from 'express'
import { z } from 'zod'

import * as controller from '../controllers/media.controller.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { uploadSingleImage } from '../middlewares/upload.js'
import { validate } from '../middlewares/validate.js'

const listQuerySchema = z.object({
  mediaType: z.enum(['cover', 'gallery', 'home_gallery', 'author', 'general']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  cursor: z.string().trim().min(1).optional(),
})

const router = Router()

// GET /api/media — list assets (optionally filtered by mediaType) with public URLs.
router.get('/', validate(listQuerySchema, 'query'), asyncHandler(controller.listMedia))

// POST /api/media — upload, optimise (WebP), store in Tigris, save metadata.
router.post('/', uploadSingleImage, asyncHandler(controller.createMedia))

export default router
