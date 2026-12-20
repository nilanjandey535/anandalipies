import { randomUUID } from 'node:crypto'

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

import { env } from './env.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * Public delivery base for the Tigris public bucket.
 * Tigris serves public buckets from https://<bucket>.t3.tigrisblob.io — anonymous
 * reads against the S3 endpoints (t3.storage.dev) are rejected with 403. The
 * domain is derived from the bucket name, so TIGRIS_PUBLIC_BASE_URL is only
 * needed when overriding it (e.g. a custom domain).
 */
const publicBase =
  env.tigris.publicBaseUrl ||
  (env.tigris.publicBucket ? `https://${env.tigris.publicBucket}.t3.tigrisblob.io` : '')

/**
 * Turn a stored media location into a browser-usable URL.
 * - Already absolute (http/https) → returned as-is.
 * - Otherwise treated as an object key and prefixed with the public base.
 * - Returns null when there is nothing to resolve.
 */
export function publicObjectUrl(location) {
  if (!location) return null
  if (/^https?:\/\//i.test(location)) return location
  if (!publicBase) return null
  return `${publicBase}/${String(location).replace(/^\/+/, '')}`
}

/* =============================================================
   Tigris (S3-compatible) object storage
   ============================================================= */

const s3 = new S3Client({
  region: env.tigris.region,
  endpoint: env.tigris.endpoint,
  // Tigris requires path-style addressing.
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.tigris.accessKeyId,
    secretAccessKey: env.tigris.secretAccessKey,
  },
})

/**
 * Build the object key for a new public media asset.
 * Only the relative key is ever persisted — never a full delivery URL.
 * Example: `media/gallery/abc123.webp`
 *
 * @param {string} mediaType  cover | gallery | home_gallery | author | general
 * @param {string} extension  file extension without the dot
 */
export function buildMediaObjectKey(mediaType = 'general', extension = 'webp') {
  const folder = String(mediaType).replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'general'
  return `media/${folder}/${randomUUID()}.${extension}`
}

/**
 * Upload a buffer to the Tigris public bucket.
 *
 * @param {object} params
 * @param {string} params.key          object key (relative, e.g. media/gallery/x.webp)
 * @param {Buffer} params.body         file contents
 * @param {string} params.contentType  MIME type
 * @returns {Promise<string>} the object key
 */
export async function uploadPublicObject({ key, body, contentType }) {
  if (!env.tigris.publicBucket) {
    throw new ApiError(500, 'STORAGE_NOT_CONFIGURED', 'Tigris public bucket is not configured.')
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: env.tigris.publicBucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  )

  return key
}

/** Best-effort removal of an object from the public bucket. */
export async function deletePublicObject(key) {
  if (!env.tigris.publicBucket || !key) return
  await s3.send(new DeleteObjectCommand({ Bucket: env.tigris.publicBucket, Key: key }))
}

/* =============================================================
   Private bucket — standalone publication content (Plate JSON)
   ============================================================= */

/**
 * The object key prefix that holds everything a publication owns.
 * Example: `publications/<uuid>/`
 *
 * @param {string} publicationId
 */
export function buildPublicationPrefix(publicationId) {
  const id = String(publicationId).replace(/[^a-z0-9-]/gi, '')
  return `publications/${id}/`
}

/**
 * Build the object key for a publication's standalone content document.
 * Example: `publications/<uuid>/content/version-1.json`
 *
 * @param {string} publicationId
 * @param {number} [version]
 */
export function buildPublicationContentKey(publicationId, version = 1) {
  const n = Number(version)
  const safeVersion = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1
  return `${buildPublicationPrefix(publicationId)}content/version-${safeVersion}.json`
}

/**
 * Build the object key for one chapter / section document.
 * Example (novel):  publications/<uuid>/chapters/chapter-1/version-1.json
 * Example (article): publications/<uuid>/sections/section-2/version-1.json
 *
 * Kept under the same `publications/<id>/` prefix as the main content so the
 * prefix sweep in deletePrivatePrefix still removes every chapter / section.
 *
 * @param {string} publicationId
 * @param {'chapter'|'section'} sectionType
 * @param {number} position       the chapter / section number
 * @param {number} [version]
 */
export function buildPublicationSectionKey(publicationId, sectionType, position, version = 1) {
  const folder = sectionType === 'chapter' ? 'chapters' : 'sections'
  const n = Number(position)
  const safePosition = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1
  const v = Number(version)
  const safeVersion = Number.isFinite(v) && v > 0 ? Math.floor(v) : 1
  return `${buildPublicationPrefix(publicationId)}${folder}/${sectionType}-${safePosition}/version-${safeVersion}.json`
}

/**
 * Upload a serialised document (Plate JSON) to the Tigris private bucket.
 * Only the relative key is persisted — the reader never gets a direct URL;
 * the API proxies the content (see getPrivateObjectText).
 *
 * @param {object} params
 * @param {string} params.key          object key (e.g. publications/<id>/content/version-1.json)
 * @param {Buffer|string} params.body  serialised JSON
 * @param {string} [params.contentType]
 * @returns {Promise<string>} the object key
 */
export async function uploadPrivateObject({ key, body, contentType = 'application/json' }) {
  if (!env.tigris.privateBucket) {
    throw new ApiError(500, 'STORAGE_NOT_CONFIGURED', 'Tigris private bucket is not configured.')
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: env.tigris.privateBucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      // Content is versioned by key, so it can be cached without fear of staleness.
      CacheControl: 'private, max-age=31536000, immutable',
    })
  )

  return key
}

/**
 * Read an object back from the private bucket as a UTF-8 string.
 * Returns null when the object does not exist.
 */
export async function getPrivateObjectText(key) {
  if (!env.tigris.privateBucket || !key) return null
  try {
    const result = await s3.send(
      new GetObjectCommand({ Bucket: env.tigris.privateBucket, Key: key })
    )
    return await result.Body.transformToString('utf-8')
  } catch (err) {
    if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) return null
    throw err
  }
}

/** Best-effort removal of an object from the private bucket. */
export async function deletePrivateObject(key) {
  if (!env.tigris.privateBucket || !key) return
  await s3.send(new DeleteObjectCommand({ Bucket: env.tigris.privateBucket, Key: key }))
}

/**
 * Remove every object stored under a prefix from the private bucket.
 *
 * The database only tracks the newest content key, so earlier versions — and
 * every chapter / section document — can only be found by listing the folder.
 * Paginates and deletes in batches of up to 1000 (the S3 limit per request).
 *
 * @param {string} prefix  object key prefix, e.g. `publications/<uuid>/`
 * @returns {Promise<number>} how many objects were removed
 */
export async function deletePrivatePrefix(prefix) {
  if (!env.tigris.privateBucket || !prefix) return 0

  let removed = 0
  let continuationToken

  do {
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: env.tigris.privateBucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    )

    const keys = (listed.Contents ?? []).map((object) => object.Key).filter(Boolean)

    if (keys.length) {
      await s3.send(
        new DeleteObjectsCommand({
          Bucket: env.tigris.privateBucket,
          Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
        })
      )
      removed += keys.length
    }

    continuationToken = listed.IsTruncated ? listed.NextContinuationToken : undefined
  } while (continuationToken)

  return removed
}

