import { getPrivateObjectText, publicObjectUrl } from '../config/storage.js'
import * as repository from '../repositories/publication.repository.js'
import cache, { cacheKeys, CACHE_GROUPS, invalidateByPrefix } from './cache.service.js'
import { ApiError } from '../utils/ApiError.js'
import { toBlocks, toLines, toParagraphs, toRichBlocks, toRichLines } from '../utils/content.js'
import { formatBengaliDate, formatEnglishDate } from '../utils/date.js'

/* DB `type` (singular) → frontend category (uppercase plural) + Bengali label. */
const CATEGORY_BY_TYPE = {
  poem: 'POETRY',
  story: 'STORIES',
  novel: 'NOVELS',
  article: 'ARTICLES',
}

const CATEGORY_BN_BY_TYPE = {
  poem: 'কবিতা',
  story: 'গল্প',
  novel: 'উপন্যাস',
  article: 'প্রবন্ধ',
}

/**
 * Map a raw `publications` row into the DTO shape the frontend expects.
 * See src/hooks/useFeaturedPublications.js for the contract.
 */
function toPublicationDto(row) {
  const publishedAt = row.published_at ?? row.created_at
  const genres = Array.isArray(row.genre_names) ? row.genre_names : []

  return {
    id: row.id,
    type: row.type,
    category: CATEGORY_BY_TYPE[row.type] ?? 'ARTICLES',
    categoryBn: CATEGORY_BN_BY_TYPE[row.type] ?? '',
    title: row.title,
    slug: row.slug,
    language: row.language,
    genre: genres.join(', ') || null,
    genres,
    publicationYear: row.publication_year,
    description: row.description,
    excerpt: row.excerpt,
    readingTimeMinutes: row.reading_time_minutes,
    collection: row.collection,
    mood: row.mood,
    format: row.format,
    workStatus: row.work_status,
    featured: row.featured,
    coverImage: publicObjectUrl(row.cover_key),
    sectionCount: row.section_count ?? 0,
    publishedAt: row.published_at,
    date: publishedAt ? new Date(publishedAt).toISOString() : null,
    dateBn: formatBengaliDate(publishedAt),
    dateEn: formatEnglishDate(publishedAt),
  }
}

/**
 * List published publications — the "latest publications" listing. Cached by
 * its filter/scroll position; invalidated whenever a publication is written.
 */
export async function listPublications({ featured, limit, offset, sort }) {
  const key = cacheKeys.publicationList({ sort, featured, limit, offset })
  const cached = cache.get(key)
  if (cached) return cached

  const { rows, total } = await repository.findPublished({ featured, limit, offset, sort })

  const result = {
    publications: rows.map(toPublicationDto),
    total,
    limit,
    offset,
  }
  cache.set(key, result)
  return result
}

/* Display order of the Featured Publications section, and how many cards each
   type contributes to it. */
const FEATURED_TYPES = ['poem', 'story', 'novel', 'article']
const FEATURED_PER_TYPE = 2

/**
 * The best-rated (then most recently updated) publications for each type — up
 * to FEATURED_PER_TYPE each, grouped in FEATURED_TYPES order.
 *
 * A type with nothing published still gets a group, so the section keeps its
 * shape and the reader can still follow that group's link to the full listing.
 *
 * The shaped result is cached in memory (5-minute TTL): the first reader runs
 * the SQL, everyone else in the window is served from the cache. Writers call
 * invalidatePublicationCache() so an edit shows up immediately.
 */
export async function listLatestByType() {
  const key = cacheKeys.homepageFeatured()
  const cached = cache.get(key)
  if (cached) return cached

  const rows = await repository.findTopByType(FEATURED_TYPES, FEATURED_PER_TYPE)

  const groups = FEATURED_TYPES.map((type) => ({
    type,
    category: CATEGORY_BY_TYPE[type] ?? 'ARTICLES',
    categoryBn: CATEGORY_BN_BY_TYPE[type] ?? '',
    publications: rows
      .filter((row) => row.type === type)
      .map((row) => ({
        ...toPublicationDto(row),
        averageRating: row.average_rating,
        ratingCount: row.rating_count ?? 0,
      })),
  }))

  const result = { groups, total: rows.length }
  cache.set(key, result)
  return result
}

/**
 * Drop every cached publication read (featured section, listings, detail and
 * tables of contents). Called after a publication, chapter, character, genre or
 * tag change so the next reader sees the new state instead of the cached one.
 */
export function invalidatePublicationCache() {
  return invalidateByPrefix(CACHE_GROUPS.publications)
}

/** One published publication's detail metadata. Cached; misses are not cached. */
export async function getPublicationBySlug(slug) {
  const key = cacheKeys.publicationDetail(slug)
  const cached = cache.get(key)
  if (cached) return cached

  const row = await repository.findPublishedBySlug(slug)
  if (!row) {
    throw ApiError.notFound('Publication not found')
  }

  const dto = toPublicationDto(row)
  cache.set(key, dto)
  return dto
}

/* =============================================================
   Publication page — Table of Contents + reader content
   ============================================================= */

/**
 * One cursor-paginated page of a publication's published chapters, in reading
 * order. `cursor` is the previous page's `nextCursor` (a `position` value), so
 * the list stays stable while new chapters are added.
 */
export async function listPublicationSections(slug, { limit = 20, cursor } = {}) {
  const key = cacheKeys.publicationSections(slug, { limit, cursor })
  const cached = cache.get(key)
  if (cached) return cached

  const row = await repository.findPublishedBySlug(slug)
  if (!row) {
    throw ApiError.notFound('Publication not found')
  }

  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.findPublishedSectionPage(row.id, {
    limit: limit + 1,
    cursor: cursor ?? null,
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows
  const last = pageRows[pageRows.length - 1] ?? null

  const sections = pageRows.map((section) => ({
    id: section.id,
    number: section.position,
    title: section.title,
    publishedAt: section.published_at ? new Date(section.published_at).toISOString() : null,
    dateEn: formatEnglishDate(section.published_at),
  }))

  const result = {
    sections,
    nextCursor: hasMore && last ? String(last.position) : null,
    hasMore,
    total: row.section_count ?? 0,
  }
  cache.set(key, result)
  return result
}

/**
 * The whole content of one published publication, shaped for the reader
 * (chapters / sections / poem lines). Reuses the per-type library mapping so
 * the reader shows exactly the same text as the library pages.
 */
export async function getPublicationReaderBySlug(slug) {
  const row = await repository.findPublishedBySlug(slug)
  if (!row) {
    throw ApiError.notFound('Publication not found')
  }
  return toLibraryDto(row)
}

/* =============================================================
   Per-type library listings (Poem / Story / Novel / Article pages)
   -------------------------------------------------------------
   These return objects shaped like the frontend fixtures so the
   existing page components can render real database data without
   any UI change. Fields the database has no value for stay empty
   and the components hide those blocks.
   ============================================================= */

/* Average reading speed used to estimate minutes from the stored text. */
const READING_CPM = 150

const WORK_STATUS_LABELS = { ongoing: 'Ongoing', completed: 'Completed' }

function capitalize(value) {
  const str = String(value ?? '')
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''
}

/** Read + parse one stored Plate document; null when missing or unreadable. */
async function loadDocument(key) {
  if (!key) return null
  const text = await getPrivateObjectText(key)
  if (text == null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function estimateMinutes(text) {
  const chars = String(text ?? '').replace(/\s+/g, '').length
  return Math.max(1, Math.ceil(chars / READING_CPM))
}

function countWords(text) {
  return String(text ?? '').trim().split(/\s+/).filter(Boolean).length
}

/** Fields common to every library card. */
function toLibraryBase(row, tags) {
  const publishedAt = row.published_at ?? row.created_at
  const genres = Array.isArray(row.genre_names) ? row.genre_names : []

  return {
    id: row.id,
    type: row.type,
    slug: row.slug,
    title: row.title,
    language: row.language,
    year: row.publication_year,
    description: row.description,
    excerpt: row.excerpt,
    featured: row.featured,
    coverImage: publicObjectUrl(row.cover_key),
    genres,
    genre: genres.join(', ') || null,
    tags: tags.map((tag) => tag.name),
    collection: row.collection,
    mood: row.mood,
    format: row.format,
    workStatus: row.work_status,
    poemLength: row.poem_length,
    readingTimeMinutes: row.reading_time_minutes,
    publishedAt: row.published_at,
    date: publishedAt ? new Date(publishedAt).toISOString() : null,
    dateBn: formatBengaliDate(publishedAt),
    dateEn: formatEnglishDate(publishedAt),
  }
}

/* Poem — the stored document becomes the reader `lines` ('' keeps stanza breaks). */
async function toPoemDto(row, tags) {
  const doc = await loadDocument(row.content_object_key)
  return {
    ...toLibraryBase(row, tags),
    titleEn: null,
    collectionEn: null,
    editorPick: false,
    lines: toLines(doc),
    richLines: toRichLines(doc),
    blocks: toRichBlocks(doc),
    readingTime: null,
  }
}

/* Story — the stored document becomes one chapter of typed content blocks. */
async function toStoryDto(row, tags) {
  const characters = await repository.findCharactersByPublication(row.id)
  const doc = await loadDocument(row.content_object_key)
  const blocks = toBlocks(doc)
  const text = blocks.map((block) => block.text).join(' ')
  const minutes = estimateMinutes(text)

  const richBlocks = toRichBlocks(doc)
  const chapters = richBlocks.length
    ? [{ title: row.title, titleBn: null, titleEn: null, content: blocks, blocks: richBlocks }]
    : []

  return {
    ...toLibraryBase(row, tags),
    titleBn: null,
    titleEn: null,
    genreBn: null,
    genresBn: [],
    author: null,
    descriptionBn: null,
    creationDate: null,
    publicationDate: row.published_at ? formatEnglishDate(row.published_at) : null,
    readingTime: `${minutes} min read`,
    readingMinutes: minutes,
    storyType: 'standalone',
    seriesStatus: null,
    editorPick: false,
    characters: characters.map((character) => ({
      name: character.name,
      nameBn: null,
      role: character.role,
      description: character.description,
    })),
    reviews: [],
    chapters,
  }
}

/* Novel — published chapters become the reader chapters, grouped in one volume. */
async function toNovelDto(row, tags) {
  const [characters, sections] = await Promise.all([
    repository.findCharactersByPublication(row.id),
    repository.findPublishedSections(row.id),
  ])

  const chapters = []
  for (const section of sections) {
    const doc = await loadDocument(section.content_object_key)
    chapters.push({
      number: section.position,
      title: section.title,
      titleBn: null,
      titleEn: null,
      status: 'published',
      paragraphs: toParagraphs(doc),
      blocks: toRichBlocks(doc),
    })
  }

  return {
    ...toLibraryBase(row, tags),
    titleBn: null,
    titleEn: null,
    genreBn: null,
    author: null,
    descriptionBn: null,
    publicationDate: row.published_at ? formatEnglishDate(row.published_at) : null,
    status: WORK_STATUS_LABELS[row.work_status] ?? null,
    pages: null,
    editorPick: false,
    characters: characters.map((character) => ({
      name: character.name,
      nameBn: null,
      role: character.role,
      description: character.description,
    })),
    reviews: [],
    chapters,
    volumes: chapters.length
      ? [{ title: '', subtitle: null, chapterIndexes: chapters.map((_, index) => index) }]
      : [],
  }
}

/* Article — published sections become the reader sections. */
async function toArticleDto(row, tags) {
  const sections = await repository.findPublishedSections(row.id)

  const built = []
  for (const section of sections) {
    const doc = await loadDocument(section.content_object_key)
    built.push({
      number: section.position,
      title: section.title,
      titleBn: null,
      titleEn: null,
      paragraphs: toParagraphs(doc),
      blocks: toRichBlocks(doc),
    })
  }

  const text = built.flatMap((section) => section.paragraphs).join(' ')

  return {
    ...toLibraryBase(row, tags),
    titleBn: null,
    titleEn: null,
    categoryBn: null,
    category: row.format ? capitalize(row.format) : null,
    author: null,
    descriptionBn: null,
    publicationDate: row.published_at ? formatEnglishDate(row.published_at) : null,
    editorPick: false,
    keyIdeas: [],
    reviews: [],
    readMinutes: estimateMinutes(text),
    wordCount: countWords(text),
    sections: built,
  }
}

/** Map one published row into its library-card shape for its type. */
async function toLibraryDto(row) {
  const tags = await repository.findTagsByPublication(row.id)
  switch (row.type) {
    case 'poem':
      return toPoemDto(row, tags)
    case 'story':
      return toStoryDto(row, tags)
    case 'novel':
      return toNovelDto(row, tags)
    case 'article':
      return toArticleDto(row, tags)
    default:
      return toLibraryBase(row, tags)
  }
}

/**
 * Published publications of one type, ready for the Poem / Story / Novel /
 * Article pages. Each item carries everything the list and reader need.
 */
export async function listPublicationsByType(type, { limit = 50, offset = 0 } = {}) {
  const key = cacheKeys.publicationsByType(type, { limit, offset })
  const cached = cache.get(key)
  if (cached) return cached

  const { rows, total } = await repository.findPublishedByType({ type, limit, offset })
  const publications = await Promise.all(rows.map(toLibraryDto))

  const result = { type, publications, total, limit, offset }
  cache.set(key, result)
  return result
}

/* =============================================================
   Quick Search — published publications across every type
   -------------------------------------------------------------
   Matches the term against title, description, excerpt, genre and
   tag names. Cursor-based: pass the previous response's `nextCursor`
   back as `cursor` to load the following page.
   ============================================================= */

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
 * Quick Search over published publications, newest first.
 * Only published rows are returned; drafts and archives stay hidden.
 */
export async function searchPublications({ q, limit = 20, cursor } = {}) {
  // Fetch one extra row so we know whether a further page exists.
  const rows = await repository.searchPublished({
    q,
    limit: limit + 1,
    cursor: decodeCursor(cursor),
  })

  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const publications = pageRows.map(toPublicationDto)
  const last = pageRows[pageRows.length - 1]
  const nextCursor = hasMore && last ? encodeCursor(last) : null

  return { query: q, publications, nextCursor, hasMore, limit }
}
