import * as mediaService from '../services/media.service.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * POST /api/admin/media
 * multipart/form-data: file (required)
 *
 * Admin uploads are always stored as `home_gallery` assets, regardless of any
 * mediaType sent by the client. The service runs the usual pipeline:
 *   validate → optimise to WebP (≤1000×1000) → upload to the Tigris public
 *   bucket → insert the metadata + object key into media_assets.
 */
export async function uploadGalleryImage(req, res) {
  if (!req.file) {
    throw ApiError.badRequest("No file provided. Send multipart/form-data with a 'file' field.")
  }

  const media = await mediaService.createMediaAsset({
    buffer: req.file.buffer,
    originalFilename: req.file.originalname,
    mediaType: 'home_gallery',
    altText: req.body?.altText,
    description: req.body?.description,
  })

  res.status(201).json({ media })
}

/**
 * DELETE /api/admin/media/:id
 *
 * Deletes the image's row from media_assets. The stored file is left in the
 * Tigris public bucket. Resolves to `{ media }` with the deleted asset's metadata.
 */
export async function deleteGalleryImage(req, res) {
  const media = await mediaService.deleteMedia(req.params.id)
  res.json({ media })
}
