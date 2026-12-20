import { Router } from 'express'
import { z } from 'zod'

import * as controller from '../controllers/publication.controller.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { validate } from '../middlewares/validate.js'

const router = Router()

const listQuerySchema = z.object({
  featured: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(['publishedAt:desc', 'publishedAt:asc']).default('publishedAt:desc'),
})

const typeParamsSchema = z.object({
  type: z.enum(['poem', 'story', 'novel', 'article']),
})

const listByTypeQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

/* Quick Search — the term must be at least 2 characters. */
const searchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Search for at least 2 characters').max(100),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().trim().min(1).optional(),
})

/* Table of Contents — cursor is the previous page's last chapter position. */
const sectionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.coerce.number().int().min(1).optional(),
})

// GET /api/publications?featured=true&limit=4&sort=publishedAt:desc
router.get('/', validate(listQuerySchema, 'query'), asyncHandler(controller.listPublications))

// GET /api/publications/latest-by-type  (Featured Publications section)
// Registered before /:slug so "latest-by-type" is not read as a slug.
router.get('/latest-by-type', asyncHandler(controller.getLatestByType))

// GET /api/publications/search?q=…&limit=20&cursor=…  (Quick Search)
// Registered before /:slug so "search" is not read as a slug.
router.get('/search', validate(searchQuerySchema, 'query'), asyncHandler(controller.searchPublications))

// GET /api/publications/type/:type  (Poem / Story / Novel / Article library)
// Registered before /:slug so "type" is not read as a slug.
router.get(
  '/type/:type',
  validate(typeParamsSchema, 'params'),
  validate(listByTypeQuerySchema, 'query'),
  asyncHandler(controller.listPublicationsByType)
)

// GET /api/publications/:slug/content  (stored Plate document, read-only)
router.get('/:slug/content', asyncHandler(controller.getPublicationContent))

// GET /api/publications/:slug/sections  (Table of Contents, cursor-paginated)
router.get(
  '/:slug/sections',
  validate(sectionsQuerySchema, 'query'),
  asyncHandler(controller.listPublicationSections)
)

// GET /api/publications/:slug/reader  (full content for the reader view)
router.get('/:slug/reader', asyncHandler(controller.getPublicationReader))

// GET /api/publications/:slug
router.get('/:slug', asyncHandler(controller.getPublication))

export default router
