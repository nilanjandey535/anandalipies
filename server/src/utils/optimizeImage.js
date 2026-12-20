import sharp from 'sharp'

/**
 * Optimise an uploaded image and convert it to WebP.
 *
 * Resizes to fit inside the preset for the given media type (never enlarging),
 * auto-rotates according to EXIF orientation, and re-encodes as WebP.
 *
 * @param {Buffer} inputBuffer  raw uploaded image bytes
 * @param {string} [mediaType]  one of cover | gallery | home_gallery | author | general
 * @returns {Promise<{ buffer: Buffer, mimeType: string, extension: string, width: number, height: number, sizeBytes: number }>}
 */
export async function optimizeImage(
  inputBuffer,
  mediaType = 'general'
) {
  const presets = {
    cover: {
      width: 1000,
      height: 1400,
    },
    gallery: {
      width: 1600,
      height: 1600,
    },
    home_gallery: {
      width: 1000,
      height: 1000,
    },
    author: {
      width: 600,
      height: 600,
    },
    general: {
      width: 1600,
      height: 1600,
    },
  }

  const dimensions = presets[mediaType] || presets.general

  const result = await sharp(inputBuffer)
    .rotate()
    .resize({
      width: dimensions.width,
      height: dimensions.height,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({
      quality: 82,
      effort: 4,
    })
    .toBuffer({ resolveWithObject: true })

  return {
    buffer: result.data,
    mimeType: 'image/webp',
    extension: 'webp',
    width: result.info.width,
    height: result.info.height,
    sizeBytes: result.info.size,
  }
}
