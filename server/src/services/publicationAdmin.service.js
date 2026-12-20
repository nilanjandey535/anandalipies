import { randomUUID } from 'node:crypto'

import {
  buildPublicationContentKey,
  buildPublicationPrefix,
  buildPublicationSectionKey,
  deletePrivateObject,
  deletePrivatePrefix,
  getPrivateObjectText,
  publicObjectUrl,
  uploadPrivateObject,
} from '../config/storage.js'
import * as mediaRepository from '../repositories/media.repository.js'
import * as repository from '../repositories/publicationAdmin.repository.js'
import { ApiError } from '../utils/ApiError.js'
import { invalidatePublicationCache } from './publication.service.js'

/* Publication `type` values allowed by the publications table CHECK. */
export const PUBLICATION_TYPES = ['poem', 'story', 'novel', 'article']

/* The home page shows at most this many featured works per type. Poems are exempt. */
export const FEATURED_LIMIT = 6

/* Plural nouns used in the featured-cap message. */
const TYPE_NOUNS = { poem: 'poems', story: 'stories', novel: 'novels', article: 'articles' }

/** Featured picks are capped for every type except poems. */
function isFeaturedCapped(type) {
  return type !== 'poem'
}

/**
 * Throw when featuring another work would exceed the per-type home-page cap.
 * `alreadyFeatured` skips the check for a work that is already featured, so
 * re-saving it (or editing its other fields) never trips the guard.
 */
async function assertFeaturedAllowed(type, alreadyFeatured = false) {
  if (!isFeaturedCapped(type) || alreadyFeatured) return
  const count = await repository.countFeaturedByType(type)
  if (count >= FEATURED_LIMIT) {
    throw ApiError.badRequest(
      `You can feature at most ${FEATURED_LIMIT} ${TYPE_NOUNS[type]} on the home page. Unfeature one first.`
    )
  }
}

/* Language is stored as a display label. The UI offers English / Bengali. */
const LANGUAGE_LABELS = { english: 'English', bengali: 'Bengali' }

const STATUSES = new Set(['draft', 'published', 'archived'])

/* Article format values — mirror the publications_article_format_check constraint. */
const ARTICLE_FORMATS = ['critique', 'essay', 'memoir', 'interview']

/* Story reading-time buckets — mirror the publications_reading_time_check constraint. */
const STORY_READING_TIMES = ['within_5_min', '5_to_10_min', '10_to_15_min', 'over_15_min']

/**
 * URL-safe slug that keeps Unicode letters/numbers (so Bengali survives).
 * Length-capped well under the publications.slug VARCHAR(280).
 */
function slugify(input) {
  return String(input)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 240)
}

function requireName(value, label, max) {
  const name = String(value ?? '').trim()
  if (!name) throw ApiError.badRequest(`${label} is required.`)
  if (name.length > max) throw ApiError.badRequest(`${label} must be at most ${max} characters.`)
  return name
}

function normalizeLanguage(value) {
  const label = LANGUAGE_LABELS[String(value ?? '').trim().toLowerCase()]
  if (!label) throw ApiError.badRequest("language must be either 'English' or 'Bengali'.")
  return label
}

/** Find a free slug derived from the title (appends -2, -3 … on collision). */
async function uniqueSlug(title) {
  const base = slugify(title) || `publication-${randomUUID().slice(0, 8)}`
  let candidate = base
  let n = 2
  while (await repository.slugExists(candidate)) {
    candidate = `${base}-${n}`.slice(0, 280)
    n += 1
    if (n > 500) return `${base}-${randomUUID().slice(0, 8)}`
  }
  return candidate
}

/** Map a publications row + its tags/genres into the admin-facing shape. */
function toAdminDto(row, tags = [], genres = []) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    slug: row.slug,
    language: row.language,
    genres: genres.map((genre) => ({ id: genre.id, name: genre.name, slug: genre.slug })),
    publicationYear: row.publication_year,
    description: row.description,
    excerpt: row.excerpt,
    readingTimeMinutes: row.reading_time_minutes,
    status: row.status,
    featured: row.featured,
    hasContent: Boolean(row.content_object_key),
    contentObjectKey: row.content_object_key,
    coverMediaId: row.cover_media_id,
    coverImage: publicObjectUrl(row.cover_key),
    collection: row.collection,
    mood: row.mood,
    format: row.format,
    workStatus: row.work_status,
    poemLength: row.poem_length,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tags: tags.map((tag) => ({ id: tag.id, name: tag.name, slug: tag.slug })),
  }
}

/** Resolve a list of genre names into genre ids, creating any that are new. */
async function resolveGenreIds(rawGenres) {
  const ids = []
  if (!Array.isArray(rawGenres)) return ids
  const seen = new Set()
  for (const rawGenre of rawGenres) {
    const name = String(rawGenre ?? '').trim()
    if (!name) continue
    const slug = slugify(name) || name.toLowerCase()
    if (seen.has(slug)) continue
    seen.add(slug)
    const genre = await repository.findOrCreateGenre(name.slice(0, 100), slug)
    if (genre) ids.push(genre.id)
  }
  return ids
}

/** Resolve a list of tag names into tag ids, creating any that are new. */
async function resolveTagIds(rawTags) {
  const ids = []
  if (!Array.isArray(rawTags)) return ids
  const seen = new Set()
  for (const rawTag of rawTags) {
    const name = String(rawTag ?? '').trim()
    if (!name) continue
    const slug = slugify(name) || name.toLowerCase()
    if (seen.has(slug)) continue
    seen.add(slug)
    const tag = await repository.findOrCreateTag(name.slice(0, 100), slug)
    if (tag) ids.push(tag.id)
  }
  return ids
}

/** Parse an optional integer year ('' / null clears it). */
function parseYear(value) {
  if (value == null || value === '') return null
  const year = Number(value)
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw ApiError.badRequest('publicationYear must be an integer between 1 and 9999.')
  }
  return year
}

/* ---------------------------- genres ---------------------------- */

export function listGenres() {
  return repository.listGenres()
}

export async function createGenre(rawName) {
  const name = requireName(rawName, 'Genre name', 100)
  const genre = await repository.findOrCreateGenre(name, slugify(name) || name.toLowerCase())
  // A new genre changes the genre listings and the publication DTOs that carry it.
  invalidatePublicationCache()
  return genre
}

/* ----------------------------- tags ----------------------------- */

export function listTags() {
  return repository.listTags()
}

export async function createTag(rawName) {
  const name = requireName(rawName, 'Tag name', 100)
  const tag = await repository.findOrCreateTag(name, slugify(name) || name.toLowerCase())
  // A new tag changes the tag listings and the publication DTOs that carry it.
  invalidatePublicationCache()
  return tag
}

/* ------------------------- publications ------------------------- */

/** Encode a `(created_at, id)` keyset position into an opaque cursor string. */
function encodeCursor(row) {
  return Buffer.from(`${row.created_at.toISOString()}|${row.id}`).toString('base64url')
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
 * List publications (all statuses), newest first, optionally filtered by type.
 *
 * Cursor-based pagination: pass the previous response's `nextCursor` back as
 * `cursor` to fetch the following page. `hasMore` is true while more rows exist.
 */
export async function listPublications({ type, limit = 50, cursor } = {}) {
  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.listPublications({
    type,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const publications = await Promise.all(
    pageRows.map(async (row) =>
      toAdminDto(
        row,
        await repository.findTagsByPublication(row.id),
        await repository.findGenresByPublication(row.id)
      )
    )
  )

  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  // How many works of this type are already featured (drives the home-page cap).
  const featuredCount =
    type && isFeaturedCapped(type) ? await repository.countFeaturedByType(type) : null

  return { publications, nextCursor, hasMore, limit, featuredCount, featuredLimit: FEATURED_LIMIT }
}

/**
 * Quick Search across every publication (any status), newest first.
 *
 * Unlike the public search this returns drafts and archived rows too, so the
 * admin can find a work before it is published. Optionally restricted to one
 * type. Cursor-based: pass the previous response's `nextCursor` back as
 * `cursor`.
 */
export async function searchPublications({ q, type, limit = 20, cursor } = {}) {
  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.searchPublications({
    q,
    type,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const publications = await Promise.all(
    pageRows.map(async (row) =>
      toAdminDto(
        row,
        await repository.findTagsByPublication(row.id),
        await repository.findGenresByPublication(row.id)
      )
    )
  )

  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  return { query: q, publications, nextCursor, hasMore, limit }
}

/**
 * Create a publication.
 *
 *   1. validate type / language, resolve the cover media, then resolve the
 *      genres + tags (creating any that are new)
 *   2. insert the publications row
 *   3. serialise the Plate document (content) and upload it to the Tigris
 *      private bucket
 *   4. store the returned object key in publications.content_object_key
 *   5. link the genres and tags
 *
 * If step 3–5 fail the just-created row is removed so storage and the database
 * stay consistent (mirrors the media upload pipeline).
 */
export async function createPublication(input) {
  const type = String(input.type ?? '').trim().toLowerCase()
  if (!PUBLICATION_TYPES.includes(type)) {
    throw ApiError.badRequest(`type must be one of: ${PUBLICATION_TYPES.join(', ')}.`)
  }

  const title = requireName(input.title, 'Title', 255)
  const language = normalizeLanguage(input.language)

  const status = String(input.status ?? 'draft').trim().toLowerCase()
  if (!STATUSES.has(status)) {
    throw ApiError.badRequest(`status must be one of: ${[...STATUSES].join(', ')}.`)
  }

  const excerpt = input.excerpt ? String(input.excerpt).trim() : null
  const description = input.description ? String(input.description).trim() : null
  const publicationYear = parseYear(input.publicationYear)

  /* Work status is mandatory for novels: ongoing or completed. */
  let workStatus = null
  if (type === 'novel') {
    const value = String(input.workStatus ?? '').trim().toLowerCase()
    if (value !== 'ongoing' && value !== 'completed') {
      throw ApiError.badRequest("workStatus is required and must be either 'ongoing' or 'completed'.")
    }
    workStatus = value
  }

  /* Poems carry a length (short / long). */
  let poemLength = null
  if (type === 'poem' && input.poemLength) {
    const value = String(input.poemLength).trim().toLowerCase()
    if (value !== 'short' && value !== 'long') {
      throw ApiError.badRequest("poemLength must be either 'short' or 'long'.")
    }
    poemLength = value
  }

  /* Article format is mandatory and restricted to the CHECK constraint values. */
  let format = null
  if (type === 'article') {
    const value = String(input.format ?? '').trim().toLowerCase()
    if (!ARTICLE_FORMATS.includes(value)) {
      throw ApiError.badRequest(`format is required and must be one of: ${ARTICLE_FORMATS.join(', ')}.`)
    }
    format = value
  }

  /* Stories carry a reading-time bucket from the reading-time CHECK constraint. */
  let readingTimeMinutes = null
  if (type === 'story') {
    const value = String(input.readingTimeMinutes ?? '').trim().toLowerCase()
    if (!STORY_READING_TIMES.includes(value)) {
      throw ApiError.badRequest(
        `readingTimeMinutes is required and must be one of: ${STORY_READING_TIMES.join(', ')}.`
      )
    }
    readingTimeMinutes = value
  }

  /* Resolve the cover image — must reference an existing `cover` media asset. */
  let coverMediaId = null
  if (input.coverMediaId) {
    const media = await mediaRepository.findById(input.coverMediaId)
    if (!media) throw ApiError.badRequest('The selected cover image no longer exists.')
    if (media.media_type !== 'cover') {
      throw ApiError.badRequest('The selected media asset is not a cover image.')
    }
    coverMediaId = media.id
  }

  /* Resolve each genre / tag (creating new ones) into link ids. */
  const genreIds = await resolveGenreIds(input.genres)
  const tagIds = await resolveTagIds(input.tags)

  /* Featuring a new work must not push the type past the home-page cap. */
  if (input.featured) await assertFeaturedAllowed(type)

  const slug = await uniqueSlug(title)
  const publishedAt = status === 'published' ? new Date() : null

  const id = await repository.insertPublication({
    type,
    title,
    slug,
    language,
    publicationYear,
    description,
    excerpt,
    status,
    featured: Boolean(input.featured),
    coverMediaId,
    publishedAt,
    workStatus,
    poemLength,
    format,
    readingTimeMinutes,
  })

  try {
    if (input.content != null) {
      const key = buildPublicationContentKey(id, 1)
      await uploadPrivateObject({
        key,
        body: JSON.stringify(input.content),
        contentType: 'application/json',
      })
      await repository.updateContentKey(id, key)
    }
    if (genreIds.length) await repository.attachGenres(id, genreIds)
    if (tagIds.length) await repository.attachTags(id, tagIds)
  } catch (err) {
    await repository.deleteById(id).catch(() => {})
    throw err
  }

  invalidatePublicationCache()
  const row = await repository.findById(id)
  const [tags, genres] = await Promise.all([
    repository.findTagsByPublication(id),
    repository.findGenresByPublication(id),
  ])
  return toAdminDto(row, tags, genres)
}

/**
 * Update a publication's details and, optionally, its content.
 *
 * Genres / tags are replaced wholesale when supplied. When the cover changes,
 * the previous media asset is left untouched — it stays in the public bucket and
 * in media_assets.
 *
 * When `content` is supplied the document is written to the publication's
 * content key (the same deterministic key used at creation), so the previous
 * document is overwritten — nothing is left behind in the bucket. Any other
 * key the row still pointed at (e.g. a legacy key) is deleted after the update.
 */
export async function updatePublication(id, input) {
  const existing = await repository.findById(id)
  if (!existing) throw ApiError.notFound('Publication not found.')

  const data = {}

  if (input.title !== undefined) data.title = requireName(input.title, 'Title', 255)
  if (input.language !== undefined) data.language = normalizeLanguage(input.language)

  if (input.status !== undefined) {
    const status = String(input.status).trim().toLowerCase()
    if (!STATUSES.has(status)) {
      throw ApiError.badRequest(`status must be one of: ${[...STATUSES].join(', ')}.`)
    }
    data.status = status
    // Stamp published_at the first time the work goes live.
    if (status === 'published' && !existing.published_at) data.publishedAt = new Date()
  }

  if (input.excerpt !== undefined) data.excerpt = input.excerpt ? String(input.excerpt).trim() : null
  if (input.description !== undefined) {
    data.description = input.description ? String(input.description).trim() : null
  }
  if (input.featured !== undefined) {
    const nextFeatured = Boolean(input.featured)
    /* Enforce the home-page cap only when turning featured on for the first time. */
    if (nextFeatured && !existing.featured) await assertFeaturedAllowed(existing.type)
    data.featured = nextFeatured
  }
  if (input.publicationYear !== undefined) data.publicationYear = parseYear(input.publicationYear)

  if (input.collection !== undefined) {
    data.collection = input.collection ? String(input.collection).trim().slice(0, 150) : null
  }
  if (input.mood !== undefined) {
    data.mood = input.mood ? String(input.mood).trim().slice(0, 100) : null
  }

  /* Article format is mandatory and restricted to the CHECK constraint values. */
  if (existing.type === 'article') {
    if (!ARTICLE_FORMATS.includes(input.format)) {
      throw ApiError.badRequest(`format is required and must be one of: ${ARTICLE_FORMATS.join(', ')}.`)
    }
    data.format = input.format
  }

  /* Work status is mandatory for novels: ongoing or completed. */
  if (existing.type === 'novel') {
    if (input.workStatus !== 'ongoing' && input.workStatus !== 'completed') {
      throw ApiError.badRequest("workStatus is required and must be either 'ongoing' or 'completed'.")
    }
  }
  if (input.workStatus !== undefined) data.workStatus = input.workStatus

  if (input.poemLength !== undefined) {
    const value = input.poemLength ? String(input.poemLength).trim().toLowerCase() : null
    if (value && value !== 'short' && value !== 'long') {
      throw ApiError.badRequest("poemLength must be either 'short' or 'long'.")
    }
    data.poemLength = value
  }

  /* Stories carry a reading-time bucket from the reading-time CHECK constraint.
     Validated only when supplied so a content-only update (the shared editor)
     leaves the existing value untouched. */
  if (input.readingTimeMinutes !== undefined) {
    const value = String(input.readingTimeMinutes ?? '').trim().toLowerCase()
    if (!STORY_READING_TIMES.includes(value)) {
      throw ApiError.badRequest(`readingTimeMinutes must be one of: ${STORY_READING_TIMES.join(', ')}.`)
    }
    data.readingTimeMinutes = value
  }

  /* Content replacement — overwrites the publication's content key so the old
     document is gone from the bucket; a legacy key is purged after the update. */
  let staleContentKey = null
  if (input.content != null) {
    const key = buildPublicationContentKey(id, 1)
    await uploadPrivateObject({
      key,
      body: JSON.stringify(input.content),
      contentType: 'application/json',
    })
    data.contentObjectKey = key
    if (existing.content_object_key && existing.content_object_key !== key) {
      staleContentKey = existing.content_object_key
    }
  }

  /* Cover swap — the previous asset is left untouched in storage and media_assets. */
  if (input.coverMediaId !== undefined) {
    if (input.coverMediaId) {
      const media = await mediaRepository.findById(input.coverMediaId)
      if (!media) throw ApiError.badRequest('The selected cover image no longer exists.')
      if (media.media_type !== 'cover') {
        throw ApiError.badRequest('The selected media asset is not a cover image.')
      }
      data.coverMediaId = media.id
    } else {
      data.coverMediaId = null
    }
  }

  await repository.updatePublication(id, data)

  if (Array.isArray(input.genres)) {
    await repository.clearGenres(id)
    const genreIds = await resolveGenreIds(input.genres)
    if (genreIds.length) await repository.attachGenres(id, genreIds)
  }

  if (Array.isArray(input.tags)) {
    await repository.clearTags(id)
    const tagIds = await resolveTagIds(input.tags)
    if (tagIds.length) await repository.attachTags(id, tagIds)
  }

  if (staleContentKey) await deletePrivateObject(staleContentKey).catch(() => {})

  invalidatePublicationCache()
  const row = await repository.findById(id)
  const [tags, genres] = await Promise.all([
    repository.findTagsByPublication(id),
    repository.findGenresByPublication(id),
  ])
  return toAdminDto(row, tags, genres)
}

/**
 * Delete a publication and everything tied to it.
 *
 * Everything the publication stores in the private bucket lives under
 * `publications/<id>/`, so all of it is removed: the tracked content key, every
 * earlier content version, and every chapter / section document. Because the
 * database only ever records the newest key, the folder is swept by prefix —
 * the tracked keys are deleted first (no bucket listing required), then the
 * prefix sweep catches the rest.
 *
 * Storage is cleared *before* the row is deleted, so a bucket failure aborts the
 * request with the keys still intact and the delete can simply be retried. The
 * row delete then cascades to its genre / tag / character / section links, and
 * any character left without links is deleted. The cover media is left untouched
 * in the public bucket and in media_assets.
 */
export async function deletePublication(id) {
  const existing = await repository.findById(id)
  if (!existing) throw ApiError.notFound('Publication not found.')

  const [characters, sectionKeys] = await Promise.all([
    repository.findCharactersByPublication(id),
    repository.findSectionContentKeys(id),
  ])

  const contentKeys = [existing.content_object_key, ...sectionKeys].filter(Boolean)
  await Promise.all(contentKeys.map((key) => deletePrivateObject(key)))
  await deletePrivatePrefix(buildPublicationPrefix(id))

  await repository.deleteById(id)

  for (const character of characters) {
    await repository.deleteOrphanCharacter(character.id)
  }

  invalidatePublicationCache()
}

/* -------------------------- characters -------------------------- */

/** Characters linked to a story / novel. */
export async function listCharacters(publicationId) {
  const publication = await repository.findById(publicationId)
  if (!publication) throw ApiError.notFound('Publication not found.')
  const rows = await repository.findCharactersByPublication(publicationId)
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    role: row.role,
  }))
}

/**
 * Replace a story / novel's character list.
 *
 * Each entry may reference an existing character (`id`) which is updated in
 * place, or be new. Entries omitted from the payload are unlinked, and any
 * character left with no links is deleted. Name and description are both
 * optional, so a blank character row is allowed.
 */
export async function saveCharacters(publicationId, rawCharacters) {
  const publication = await repository.findById(publicationId)
  if (!publication) throw ApiError.notFound('Publication not found.')
  if (publication.type !== 'story' && publication.type !== 'novel') {
    throw ApiError.badRequest('Characters are only available for stories and novels.')
  }

  const incoming = Array.isArray(rawCharacters) ? rawCharacters : []
  const current = await repository.findCharactersByPublication(publicationId)
  const currentIds = new Set(current.map((character) => character.id))
  const keptIds = new Set()

  for (const raw of incoming) {
    const name = String(raw?.name ?? '').trim().slice(0, 150)
    const description = raw?.description ? String(raw.description).trim() : null
    const role = raw?.role ? String(raw.role).trim().slice(0, 100) : null
    const existingId = raw?.id && currentIds.has(raw.id) ? raw.id : null

    if (existingId) {
      await repository.updateCharacter(existingId, { name, description })
      await repository.linkCharacter(publicationId, existingId, role)
      keptIds.add(existingId)
    } else {
      const created = await repository.insertCharacter({ name, description })
      if (created) {
        await repository.linkCharacter(publicationId, created.id, role)
        keptIds.add(created.id)
      }
    }
  }

  for (const character of current) {
    if (keptIds.has(character.id)) continue
    await repository.unlinkCharacter(publicationId, character.id)
    await repository.deleteOrphanCharacter(character.id)
  }

  return listCharacters(publicationId)
}

/**
 * Fetch a publication's stored Plate document (admin, any status).
 * The JSON lives in the private bucket; the API proxies it to the client.
 */
export async function getPublicationContent(id) {
  const row = await repository.findById(id)
  if (!row) throw ApiError.notFound('Publication not found.')
  if (!row.content_object_key) throw ApiError.notFound('This publication has no content yet.')

  const text = await getPrivateObjectText(row.content_object_key)
  if (text == null) throw ApiError.notFound('Content could not be found in storage.')

  return { id: row.id, slug: row.slug, content: JSON.parse(text) }
}

/** Fetch the content for a published publication by slug (reader side). */
export async function getPublishedContentBySlug(slug) {
  const key = await repository.findPublishedContentKeyBySlug(slug)
  if (!key) throw ApiError.notFound('Publication not found.')

  const text = await getPrivateObjectText(key)
  if (text == null) throw ApiError.notFound('Content could not be found in storage.')

  return JSON.parse(text)
}

/* ---------------------- chapters / sections ---------------------- */

/* A publication type maps to exactly one section_type. */
const SECTION_TYPES = { novel: 'chapter', article: 'section' }

function sectionNoun(sectionType) {
  return sectionType === 'chapter' ? 'Chapter' : 'Section'
}

function normalizeSectionStatus(value) {
  const status = String(value ?? 'draft').trim().toLowerCase()
  if (status !== 'draft' && status !== 'published') {
    throw ApiError.badRequest("status must be either 'draft' or 'published'.")
  }
  return status
}

function parsePosition(value, label) {
  const position = Number(value)
  if (!Number.isInteger(position) || position < 1) {
    throw ApiError.badRequest(`${label} number must be a whole number of at least 1.`)
  }
  return position
}

/** Map a publication_sections row into its admin-facing shape. */
function toSectionDto(row) {
  return {
    id: row.id,
    sectionType: row.section_type,
    title: row.title,
    position: row.position,
    status: row.status,
    hasContent: Boolean(row.content_object_key),
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * Load a publication and confirm it uses chapters / sections.
 * Novels hold chapters, articles hold sections; other types are rejected.
 */
async function requireSectionPublication(publicationId) {
  const publication = await repository.findById(publicationId)
  if (!publication) throw ApiError.notFound('Publication not found.')
  const sectionType = SECTION_TYPES[publication.type]
  if (!sectionType) {
    throw ApiError.badRequest('Chapters are only available for novels, and sections for articles.')
  }
  return { publication, sectionType }
}

/** Every chapter / section of a publication, in reading order. */
export async function listSections(publicationId) {
  const { publication } = await requireSectionPublication(publicationId)
  const rows = await repository.listSections(publication.id)
  return rows.map(toSectionDto)
}

/**
 * Create one chapter / section.
 *
 * The title is stored in `title`, the number in `position`, and the authored
 * document (Plate JSON) is uploaded to the private bucket at a numbered key
 * (`chapters/chapter-1/…` for novels, `sections/section-1/…` for articles) so
 * it is easy to trace. When no number is supplied the next free one is used.
 * If the content upload fails the just-created row is removed.
 */
export async function createSection(publicationId, input) {
  const { publication, sectionType } = await requireSectionPublication(publicationId)
  const noun = sectionNoun(sectionType)

  const title = requireName(input.title, `${noun} title`, 255)
  const status = normalizeSectionStatus(input.status)

  const position =
    input.position != null && input.position !== ''
      ? parsePosition(input.position, noun)
      : (await repository.findMaxSectionPosition(publication.id)) + 1

  if (await repository.sectionPositionExists(publication.id, position)) {
    throw ApiError.badRequest(`A ${sectionType} with number ${position} already exists.`)
  }

  const publishedAt = status === 'published' ? new Date() : null
  const row = await repository.insertSection({
    publicationId: publication.id,
    sectionType,
    title,
    position,
    status,
    publishedAt,
  })

  try {
    if (input.content != null) {
      const key = buildPublicationSectionKey(publication.id, sectionType, position, 1)
      await uploadPrivateObject({
        key,
        body: JSON.stringify(input.content),
        contentType: 'application/json',
      })
      await repository.updateSection(row.id, { contentObjectKey: key })
    }
  } catch (err) {
    await repository.deleteSection(row.id).catch(() => {})
    throw err
  }

  // A new chapter changes the cached table of contents and section count.
  invalidatePublicationCache()
  return toSectionDto(await repository.findSectionById(publication.id, row.id))
}

/**
 * Update a chapter / section's title, number, status and/or content.
 * Replacing the content writes a fresh numbered key and removes the previous
 * one when the number (and therefore the key) changed.
 */
export async function updateSection(publicationId, sectionId, input) {
  const { publication, sectionType } = await requireSectionPublication(publicationId)
  const noun = sectionNoun(sectionType)

  const existing = await repository.findSectionById(publication.id, sectionId)
  if (!existing) throw ApiError.notFound(`${noun} not found.`)

  const data = {}

  if (input.title !== undefined) data.title = requireName(input.title, `${noun} title`, 255)

  if (input.status !== undefined) {
    const status = normalizeSectionStatus(input.status)
    data.status = status
    // Stamp published_at the first time the chapter / section goes live.
    if (status === 'published' && !existing.published_at) data.publishedAt = new Date()
  }

  if (input.position !== undefined) {
    const position = parsePosition(input.position, noun)
    if (
      position !== existing.position &&
      (await repository.sectionPositionExists(publication.id, position, existing.id))
    ) {
      throw ApiError.badRequest(`A ${sectionType} with number ${position} already exists.`)
    }
    data.position = position
  }

  let staleKey = null
  if (input.content != null) {
    const position = data.position ?? existing.position
    const key = buildPublicationSectionKey(publication.id, sectionType, position, 1)
    await uploadPrivateObject({
      key,
      body: JSON.stringify(input.content),
      contentType: 'application/json',
    })
    data.contentObjectKey = key
    if (existing.content_object_key && existing.content_object_key !== key) {
      staleKey = existing.content_object_key
    }
  }

  await repository.updateSection(existing.id, data)
  if (staleKey) await deletePrivateObject(staleKey).catch(() => {})

  // Seeing or hiding a chapter changes the cached table of contents.
  invalidatePublicationCache()
  return toSectionDto(await repository.findSectionById(publication.id, existing.id))
}

/** Delete a chapter / section and its stored document. */
export async function deleteSection(publicationId, sectionId) {
  const { publication, sectionType } = await requireSectionPublication(publicationId)
  const existing = await repository.findSectionById(publication.id, sectionId)
  if (!existing) throw ApiError.notFound(`${sectionNoun(sectionType)} not found.`)

  if (existing.content_object_key) {
    await deletePrivateObject(existing.content_object_key).catch(() => {})
  }
  await repository.deleteSection(existing.id)

  // A removed chapter changes the cached table of contents and section count.
  invalidatePublicationCache()
}

/** Fetch a chapter / section's stored Plate document (admin). */
export async function getSectionContent(publicationId, sectionId) {
  const { publication, sectionType } = await requireSectionPublication(publicationId)
  const existing = await repository.findSectionById(publication.id, sectionId)
  if (!existing) throw ApiError.notFound(`${sectionNoun(sectionType)} not found.`)
  if (!existing.content_object_key) {
    throw ApiError.notFound(`This ${sectionType} has no content yet.`)
  }

  const text = await getPrivateObjectText(existing.content_object_key)
  if (text == null) throw ApiError.notFound('Content could not be found in storage.')

  return { id: existing.id, sectionType: existing.section_type, content: JSON.parse(text) }
}
