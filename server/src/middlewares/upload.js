import multer from 'multer'

import { ApiError } from '../utils/ApiError.js'

/** Maximum accepted upload size (raw, pre-optimisation). */
const MAX_FILE_BYTES = 15 * 1024 * 1024 // 15 MB

/** Permitted input formats (the file's declared MIME type). */
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/tiff',
])

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(
        new ApiError(
          400,
          'UNSUPPORTED_MEDIA_TYPE',
          `Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, WebP, GIF, AVIF, TIFF.`
        )
      )
      return
    }
    cb(null, true)
  },
})

/**
 * Parse a single `file` field into memory and normalise multer errors into
 * ApiErrors so the central error handler can respond consistently.
 */
export function uploadSingleImage(req, res, next) {
  uploader.single('file')(req, res, (err) => {
    if (!err) {
      next()
      return
    }

    if (err instanceof ApiError) {
      next(err)
      return
    }
    if (err?.code === 'LIMIT_FILE_SIZE') {
      next(ApiError.badRequest(`File is too large. Maximum size is ${MAX_FILE_BYTES / (1024 * 1024)} MB.`))
      return
    }
    if (err?.code === 'LIMIT_UNEXPECTED_FILE') {
      next(ApiError.badRequest("Unexpected file field. Send the image in the 'file' field."))
      return
    }
    next(err)
  })
}
