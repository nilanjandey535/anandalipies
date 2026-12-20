import * as service from '../services/publication.service.js'
import * as adminService from '../services/publicationAdmin.service.js'

/** GET /api/publications */
export async function listPublications(req, res) {
  const { featured, limit, offset, sort } = req.query
  const result = await service.listPublications({ featured, limit, offset, sort })
  res.json(result)
}

/** GET /api/publications/latest-by-type */
export async function getLatestByType(_req, res) {
  const result = await service.listLatestByType()
  res.json(result)
}

/** GET /api/publications/type/:type — library listing for one type. */
export async function listPublicationsByType(req, res) {
  const { limit, offset } = req.query
  const result = await service.listPublicationsByType(req.params.type, { limit, offset })
  res.json(result)
}

/** GET /api/publications/search — quick search over published publications. */
export async function searchPublications(req, res) {
  const { q, limit, cursor } = req.query
  res.json(await service.searchPublications({ q, limit, cursor }))
}

/** GET /api/publications/:slug */
export async function getPublication(req, res) {
  const publication = await service.getPublicationBySlug(req.params.slug)
  res.json({ publication })
}

/**
 * GET /api/publications/:slug/content
 * Returns the stored Plate document for a published publication. The JSON
 * lives in the Tigris private bucket; the API proxies it so the client never
 * needs direct bucket access.
 */
export async function getPublicationContent(req, res) {
  const content = await adminService.getPublishedContentBySlug(req.params.slug)
  res.json({ content })
}

/** GET /api/publications/:slug/sections — cursor-paginated table of contents. */
export async function listPublicationSections(req, res) {
  const { limit, cursor } = req.query
  res.json(await service.listPublicationSections(req.params.slug, { limit, cursor }))
}

/** GET /api/publications/:slug/reader — full content for the reader view. */
export async function getPublicationReader(req, res) {
  const publication = await service.getPublicationReaderBySlug(req.params.slug)
  res.json({ publication })
}
