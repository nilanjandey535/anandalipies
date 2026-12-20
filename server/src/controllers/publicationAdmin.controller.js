import * as mediaService from '../services/media.service.js'
import * as service from '../services/publicationAdmin.service.js'
import { ApiError } from '../utils/ApiError.js'

/** GET /api/admin/publications — publications (any status), newest first. */
export async function listPublications(req, res) {
  const { type, limit, cursor } = req.query
  res.json(await service.listPublications({ type, limit, cursor }))
}

/** GET /api/admin/publications/search — quick search across all publications. */
export async function searchPublications(req, res) {
  const { q, type, limit, cursor } = req.query
  res.json(await service.searchPublications({ q, type, limit, cursor }))
}

/** POST /api/admin/publications — create a publication (+ store its content). */
export async function createPublication(req, res) {
  const publication = await service.createPublication(req.body)
  res.status(201).json({ publication })
}

/** PATCH /api/admin/publications/:id — update details (never the content). */
export async function updatePublication(req, res) {
  const publication = await service.updatePublication(req.params.id, req.body)
  res.json({ publication })
}

/** GET /api/admin/publications/:id/characters — story / novel characters. */
export async function listCharacters(req, res) {
  res.json({ characters: await service.listCharacters(req.params.id) })
}

/** PUT /api/admin/publications/:id/characters — replace the character list. */
export async function saveCharacters(req, res) {
  const characters = await service.saveCharacters(req.params.id, req.body.characters)
  res.json({ characters })
}

/** DELETE /api/admin/publications/:id — delete the whole publication. */
export async function deletePublication(req, res) {
  await service.deletePublication(req.params.id)
  res.status(204).end()
}

/** GET /api/admin/publications/:id/content — fetch the stored Plate document. */
export async function getPublicationContent(req, res) {
  res.json(await service.getPublicationContent(req.params.id))
}

/**
 * POST /api/admin/publications/cover
 * multipart/form-data: file (required)
 *
 * Uploads a publication cover image. The standard media pipeline runs with
 * media_type `cover`: optimise to WebP (≤1000×1400) → store in the Tigris
 * public bucket → insert the metadata + object key into media_assets. The
 * returned `media.id` is then sent as `coverMediaId` when creating a publication.
 */
export async function uploadCoverImage(req, res) {
  if (!req.file) {
    throw ApiError.badRequest("No file provided. Send multipart/form-data with a 'file' field.")
  }

  const media = await mediaService.createMediaAsset({
    buffer: req.file.buffer,
    originalFilename: req.file.originalname,
    mediaType: 'cover',
    altText: req.body?.altText,
    description: req.body?.description,
  })

  res.status(201).json({ media })
}

/** GET /api/admin/publications/:id/sections — chapters (novel) / sections (article). */
export async function listSections(req, res) {
  res.json({ sections: await service.listSections(req.params.id) })
}

/** POST /api/admin/publications/:id/sections — create a chapter / section. */
export async function createSection(req, res) {
  const section = await service.createSection(req.params.id, req.body)
  res.status(201).json({ section })
}

/** PATCH /api/admin/publications/:id/sections/:sectionId — update details / content. */
export async function updateSection(req, res) {
  const section = await service.updateSection(req.params.id, req.params.sectionId, req.body)
  res.json({ section })
}

/** DELETE /api/admin/publications/:id/sections/:sectionId — remove a chapter / section. */
export async function deleteSection(req, res) {
  await service.deleteSection(req.params.id, req.params.sectionId)
  res.status(204).end()
}

/** GET /api/admin/publications/:id/sections/:sectionId/content — the stored document. */
export async function getSectionContent(req, res) {
  res.json(await service.getSectionContent(req.params.id, req.params.sectionId))
}

/** GET /api/admin/genres */
export async function listGenres(_req, res) {
  res.json({ genres: await service.listGenres() })
}

/** POST /api/admin/genres — returns the existing or newly created genre. */
export async function createGenre(req, res) {
  res.status(201).json({ genre: await service.createGenre(req.body.name) })
}

/** GET /api/admin/tags */
export async function listTags(_req, res) {
  res.json({ tags: await service.listTags() })
}

/** POST /api/admin/tags — returns the existing or newly created tag. */
export async function createTag(req, res) {
  res.status(201).json({ tag: await service.createTag(req.body.name) })
}
