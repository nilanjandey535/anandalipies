import sharp from 'sharp'

import {
  buildMediaObjectKey,
  deletePublicObject,
  publicObjectUrl,
  uploadPublicObject,
} from '../config/storage.js'
import * as repository from '../repositories/media.repository.js'
import cache, { cacheKeys, CACHE_GROUPS, invalidateByPrefix } from './cache.service.js'
import { ApiError } from '../utils/ApiError.js'
import { optimizeImage } from '../utils/optimizeImage.js'

const MEDIA_TYPES = new Set(['cover', 'gallery', 'home_gallery', 'author', 'general'])

/** Map a media_assets row to the camelCase shape returned by the API. */
export function toMediaDto(row) {
  return {
    id: row.id,
    objectKey: row.object_key,
    url: publicObjectUrl(row.object_key),
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes == null ? null : Number(row.size_bytes),
    mediaType: row.media_type,
    altText: row.alt_text,
    description: row.description,
    width: row.width,
    height: row.height,
    createdAt: row.created_at,
  }
}

/**
 * Full upload pipeline:
 *   1. validate the buffer really is an image (and read its dimensions)
 *   2. optimise + convert to WebP via sharp
 *   3. upload the optimised buffer to the Tigris public bucket
 *   4. persist the metadata (object key only) in media_assets
 *
 * The original file is never stored — only the optimised WebP.
 *
 * @param {object} params
 * @param {Buffer} params.buffer
 * @param {string} [params.originalFilename]
 * @param {string} [params.mediaType]
 * @param {string} [params.altText]
 * @param {string} [params.description]
 * @returns {Promise<object>} the created media asset DTO
 */
export async function createMediaAsset({
  buffer,
  originalFilename,
  mediaType = 'general',
  altText,
  description,
}) {
  if (!buffer || buffer.length === 0) {
    throw ApiError.badRequest('No file was uploaded.')
  }

  const type = String(mediaType || 'general').toLowerCase()
  if (!MEDIA_TYPES.has(type)) {
    throw ApiError.badRequest(`Invalid mediaType. Allowed: ${[...MEDIA_TYPES].join(', ')}.`)
  }

  // Confirm the bytes are a real image and that it has readable dimensions.
  let metadata
  try {
    metadata = await sharp(buffer).metadata()
  } catch {
    throw ApiError.badRequest('The uploaded file is not a valid image.')
  }
  if (!metadata.width || !metadata.height) {
    throw ApiError.badRequest('The uploaded image has no readable dimensions.')
  }

  const optimized = await optimizeImage(buffer, type)
  const objectKey = buildMediaObjectKey(type, optimized.extension)

  await uploadPublicObject({
    key: objectKey,
    body: optimized.buffer,
    contentType: optimized.mimeType,
  })

  let row
  try {
    row = await repository.insert({
      objectKey,
      originalFilename: originalFilename ?? null,
      mimeType: optimized.mimeType,
      sizeBytes: optimized.sizeBytes,
      mediaType: type,
      altText: altText ?? null,
      description: description ?? null,
      width: optimized.width,
      height: optimized.height,
    })
  } catch (err) {
    // Keep storage and the database in sync: drop the object if the row fails.
    await deletePublicObject(objectKey).catch(() => {})
    throw err
  }

  // A new asset changes the gallery listing.
  invalidateByPrefix(CACHE_GROUPS.media)
  return toMediaDto(row)
}

/**
 * Delete a media asset row from media_assets. The stored image is left in the
 * Tigris public bucket — nothing is removed from storage. Throws 404 when the
 * id is unknown.
 *
 * @param {string} id  media_assets.id (uuid)
 * @returns {Promise<object>} the deleted asset DTO
 */
export async function deleteMedia(id) {
  const media = await repository.findById(id)
  if (!media) throw ApiError.notFound('Media asset not found.')

  await repository.deleteById(id)

  // A removed asset changes the gallery listing.
  invalidateByPrefix(CACHE_GROUPS.media)
  return toMediaDto(media)
}

/**
 * Encode a `(created_at, id)` keyset position into an opaque cursor string.
 * Base64url keeps it URL-safe so it can travel as a query parameter.
 *
 * Uses the database's full-precision `created_at_cursor` text when present: a JS
 * Date (and `toISOString`) only keeps milliseconds, so rows sharing the same
 * millisecond would be skipped by the next page's keyset comparison.
 */
function encodeCursor(row) {
  const stamp = row.created_at_cursor ?? row.created_at.toISOString()
  return Buffer.from(`${stamp}|${row.id}`).toString('base64url')
}

/** Decode an opaque cursor back into its `(created_at, id)` position. */
function decodeCursor(cursor) {
  if (!cursor) return null
  try {
    const raw = Buffer.from(String(cursor), 'base64url').toString('utf8')
    const sep = raw.indexOf('|')
    if (sep === -1) return null
    const createdAt = raw.slice(0, sep)
    const id = raw.slice(sep + 1)
    if (!createdAt || !id) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

/**
 * List media assets, newest first, optionally filtered by media type.
 * Each item includes the resolved public Tigris URL (`url`).
 *
 * Cursor-based pagination: pass the previous response's `nextCursor` back as
 * `cursor` to fetch the following page. `hasMore` is true while more rows exist.
 *
 * @param {object} [options]
 * @param {string} [options.mediaType]
 * @param {number} [options.limit]
 * @param {string} [options.cursor]
 * @returns {Promise<{ media: object[], nextCursor: string|null, hasMore: boolean, limit: number }>}
 */
export async function listMedia({ mediaType, limit = 24, cursor } = {}) {
  const key = cacheKeys.media({ mediaType, limit, cursor })
  const cached = cache.get(key)
  if (cached) return cached

  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.findMany({
    mediaType,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows
  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  const result = {
    media: pageRows.map(toMediaDto),
    nextCursor,
    hasMore,
    limit,
  }
  cache.set(key, result)
  return result
}
