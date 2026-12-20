import * as mediaService from '../services/media.service.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * GET /api/media?mediaType=home_gallery&limit=15&cursor=…
 * Returns media assets with their resolved Tigris public URL, plus a
 * `nextCursor` for the following page.
 */
export async function listMedia(req, res) {
  const { mediaType, limit, cursor } = req.query
  const result = await mediaService.listMedia({ mediaType, limit, cursor })
  res.json(result)
}

/**
 * POST /api/media
 * multipart/form-data:
 *   file        (required) the image
 *   mediaType   (optional) cover | gallery | home_gallery | author | general
 *   altText     (optional)
 *   description (optional)
 */
export async function createMedia(req, res) {
  if (!req.file) {
    throw ApiError.badRequest("No file provided. Send multipart/form-data with a 'file' field.")
  }

  const asset = await mediaService.createMediaAsset({
    buffer: req.file.buffer,
    originalFilename: req.file.originalname,
    mediaType: req.body?.mediaType,
    altText: req.body?.altText,
    description: req.body?.description,
  })

  res.status(201).json({ media: asset })
}
