import { query } from '../config/db.js'

/**
 * Admin-side data access for publications, genres and tags.
 *
 * All statements are parameterised. Only the pre-existing tables are used —
 * nothing here creates or alters schema.
 */

/** Columns returned for an admin publication row. */
const ADMIN_PUBLICATION_COLUMNS = `
  p.id,
  p.type,
  p.title,
  p.slug,
  p.language,
  p.publication_year,
  p.description,
  p.excerpt,
  p.reading_time_minutes,
  p.status,
  p.featured,
  p.content_object_key,
  p.cover_media_id,
  cm.object_key AS cover_key,
  p.collection,
  p.mood,
  p.format,
  p.work_status,
  p.poem_length,
  p.published_at,
  p.created_at,
  p.updated_at
`

/* Genres are many-to-many (publication_genres); the cover comes from media_assets. */
const COVER_JOIN = 'LEFT JOIN media_assets cm ON cm.id = p.cover_media_id'

/**
 * List publications, newest first, optionally filtered by type.
 *
 * Uses keyset (cursor) pagination over the sort key `(created_at, id)` so the
 * result stays stable even when new rows are inserted between page requests.
 *
 * @param {object} [options]
 * @param {string} [options.type]   poem | story | novel | article
 * @param {number} [options.limit]
 * @param {{createdAt: string, id: string}|null} [options.cursor]  last row of the previous page
 */
export async function listPublications({ type, limit = 50, cursor } = {}) {
  const params = []
  const where = []

  if (type) {
    params.push(type)
    where.push(`p.type = $${params.length}`)
  }

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(p.created_at, p.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

  params.push(limit)
  const sql = `
    SELECT ${ADMIN_PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    ${whereSql}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/**
 * Build a case-insensitive LIKE pattern for a user term, escaping the LIKE
 * wildcards (`\`, `%`, `_`) so they are matched literally.
 */
function likePattern(term) {
  return `%${String(term).replace(/[\\%_]/g, '\\$&')}%`
}

/**
 * Search publications (every status) across title, description, excerpt, genre
 * and tag names, newest first. Optionally restricted to one type.
 *
 * `title` is matched with ILIKE — the `idx_publications_title_trgm` GIN index
 * (pg_trgm) accelerates it. Cursor-based over `(created_at, id)` like
 * listPublications.
 *
 * @param {object} options
 * @param {string} options.q                      the search term (>= 2 chars)
 * @param {string} [options.type]                 poem | story | novel | article
 * @param {number} options.limit
 * @param {{createdAt: string, id: string}|null} [options.cursor]
 */
export async function searchPublications({ q, type, limit, cursor } = {}) {
  const params = [likePattern(q)]
  const where = [
    `(
      p.title ILIKE $1 ESCAPE '\\'
      OR p.description ILIKE $1 ESCAPE '\\'
      OR p.excerpt ILIKE $1 ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM publication_genres pg
        JOIN genres g ON g.id = pg.genre_id
        WHERE pg.publication_id = p.id AND g.name ILIKE $1 ESCAPE '\\'
      )
      OR EXISTS (
        SELECT 1 FROM publication_tags pt
        JOIN tags t ON t.id = pt.tag_id
        WHERE pt.publication_id = p.id AND t.name ILIKE $1 ESCAPE '\\'
      )
    )`,
  ]

  if (type) {
    params.push(type)
    where.push(`p.type = $${params.length}`)
  }

  if (cursor) {
    params.push(cursor.createdAt, cursor.id)
    where.push(
      `(p.created_at, p.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`
    )
  }

  params.push(limit)
  const sql = `
    SELECT ${ADMIN_PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE ${where.join(' AND ')}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT $${params.length}
  `
  const result = await query(sql, params)
  return result.rows
}

/**
 * Number of featured publications of one type (any status). Used to enforce the
 * home-page cap — the admin may feature at most six works of a given type.
 */
export async function countFeaturedByType(type) {
  const result = await query(
    'SELECT COUNT(*)::int AS total FROM publications WHERE type = $1 AND featured = TRUE',
    [type]
  )
  return result.rows[0]?.total ?? 0
}

/** Fetch one publication by id (any status). */
export async function findById(id) {
  const sql = `
    SELECT ${ADMIN_PUBLICATION_COLUMNS}
    FROM publications p
    ${COVER_JOIN}
    WHERE p.id = $1
    LIMIT 1
  `
  const result = await query(sql, [id])
  return result.rows[0] ?? null
}

/** True when a slug is already taken. */
export async function slugExists(slug) {
  const result = await query('SELECT 1 FROM publications WHERE slug = $1 LIMIT 1', [slug])
  return result.rowCount > 0
}

/**
 * Insert a publication. `content_object_key` starts null — the service writes
 * the content JSON to Tigris afterwards and then calls updateContentKey.
 */
export async function insertPublication(data) {
  const sql = `
    INSERT INTO publications (
      type, title, slug, language,
      publication_year, description, excerpt, status, featured, cover_media_id, published_at,
      work_status, poem_length, format, reading_time_minutes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    RETURNING id
  `
  const params = [
    data.type,
    data.title,
    data.slug,
    data.language,
    data.publicationYear,
    data.description,
    data.excerpt,
    data.status,
    data.featured,
    data.coverMediaId,
    data.publishedAt,
    data.workStatus ?? null,
    data.poemLength ?? null,
    data.format ?? null,
    data.readingTimeMinutes ?? null,
  ]
  const result = await query(sql, params)
  return result.rows[0]?.id
}

/** Persist the Tigris object key that holds the publication's JSON content. */
export async function updateContentKey(id, contentObjectKey) {
  await query(
    'UPDATE publications SET content_object_key = $2, updated_at = NOW() WHERE id = $1',
    [id, contentObjectKey]
  )
}

/** Delete a publication (used to roll back a failed create). */
export async function deleteById(id) {
  await query('DELETE FROM publications WHERE id = $1', [id])
}

/* Maps the service-level update key to the physical column. */
const UPDATABLE_COLUMNS = {
  title: 'title',
  language: 'language',
  publicationYear: 'publication_year',
  description: 'description',
  excerpt: 'excerpt',
  status: 'status',
  featured: 'featured',
  coverMediaId: 'cover_media_id',
  contentObjectKey: 'content_object_key',
  publishedAt: 'published_at',
  collection: 'collection',
  mood: 'mood',
  format: 'format',
  workStatus: 'work_status',
  poemLength: 'poem_length',
  readingTimeMinutes: 'reading_time_minutes',
}

/**
 * Patch a publication. Only the keys present on `data` are written, so callers
 * can update a single field without touching the rest. Always bumps updated_at.
 */
export async function updatePublication(id, data) {
  const sets = []
  const params = []
  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    if (data[key] === undefined) continue
    params.push(data[key])
    sets.push(`${column} = $${params.length}`)
  }
  if (!sets.length) return
  params.push(id)
  await query(
    `UPDATE publications SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`,
    params
  )
}

/* ---------------------------- genres ---------------------------- */

export async function listGenres() {
  const result = await query('SELECT id, name, slug FROM genres ORDER BY name ASC')
  return result.rows
}

/**
 * Return the genre with this name/slug, inserting it when missing.
 * Uses ON CONFLICT DO NOTHING so a concurrent insert cannot raise.
 */
export async function findOrCreateGenre(name, slug) {
  const found = await query(
    'SELECT id, name, slug FROM genres WHERE slug = $1 OR name = $2 LIMIT 1',
    [slug, name]
  )
  if (found.rows[0]) return found.rows[0]

  const inserted = await query(
    `INSERT INTO genres (name, slug) VALUES ($1, $2)
     ON CONFLICT DO NOTHING
     RETURNING id, name, slug`,
    [name, slug]
  )
  if (inserted.rows[0]) return inserted.rows[0]

  const again = await query(
    'SELECT id, name, slug FROM genres WHERE slug = $1 OR name = $2 LIMIT 1',
    [slug, name]
  )
  return again.rows[0] ?? null
}

/** Link a publication to the given genres (idempotent). */
export async function attachGenres(publicationId, genreIds) {
  if (!genreIds.length) return
  const values = genreIds.map((_, index) => `($1, $${index + 2})`).join(', ')
  await query(
    `INSERT INTO publication_genres (publication_id, genre_id)
     VALUES ${values}
     ON CONFLICT DO NOTHING`,
    [publicationId, ...genreIds]
  )
}

/** Genres attached to a publication, ordered by name. */
export async function findGenresByPublication(publicationId) {
  const sql = `
    SELECT g.id, g.name, g.slug
    FROM genres g
    JOIN publication_genres pg ON pg.genre_id = g.id
    WHERE pg.publication_id = $1
    ORDER BY g.name ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/** Remove every genre link for a publication (used before re-attaching). */
export async function clearGenres(publicationId) {
  await query('DELETE FROM publication_genres WHERE publication_id = $1', [publicationId])
}

/* ----------------------------- tags ----------------------------- */

export async function listTags() {
  const result = await query('SELECT id, name, slug FROM tags ORDER BY name ASC')
  return result.rows
}

/** Return the tag with this name/slug, inserting it when missing. */
export async function findOrCreateTag(name, slug) {
  const found = await query(
    'SELECT id, name, slug FROM tags WHERE slug = $1 OR name = $2 LIMIT 1',
    [slug, name]
  )
  if (found.rows[0]) return found.rows[0]

  const inserted = await query(
    `INSERT INTO tags (name, slug) VALUES ($1, $2)
     ON CONFLICT DO NOTHING
     RETURNING id, name, slug`,
    [name, slug]
  )
  if (inserted.rows[0]) return inserted.rows[0]

  const again = await query(
    'SELECT id, name, slug FROM tags WHERE slug = $1 OR name = $2 LIMIT 1',
    [slug, name]
  )
  return again.rows[0] ?? null
}

/** Link a publication to the given tags (idempotent). */
export async function attachTags(publicationId, tagIds) {
  if (!tagIds.length) return
  const values = tagIds.map((_, index) => `($1, $${index + 2})`).join(', ')
  await query(
    `INSERT INTO publication_tags (publication_id, tag_id)
     VALUES ${values}
     ON CONFLICT DO NOTHING`,
    [publicationId, ...tagIds]
  )
}

/** Tags attached to a publication, ordered by name. */
export async function findTagsByPublication(publicationId) {
  const sql = `
    SELECT t.id, t.name, t.slug
    FROM tags t
    JOIN publication_tags pt ON pt.tag_id = t.id
    WHERE pt.publication_id = $1
    ORDER BY t.name ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/** Remove every tag link for a publication (used before re-attaching). */
export async function clearTags(publicationId) {
  await query('DELETE FROM publication_tags WHERE publication_id = $1', [publicationId])
}

/* -------------------------- characters -------------------------- */

/** Characters linked to a publication, with their per-work role. */
export async function findCharactersByPublication(publicationId) {
  const sql = `
    SELECT c.id, c.name, c.description, pc.role
    FROM characters c
    JOIN publication_characters pc ON pc.character_id = c.id
    WHERE pc.publication_id = $1
    ORDER BY c.name ASC
  `
  const result = await query(sql, [publicationId])
  return result.rows
}

/** Insert a character row. */
export async function insertCharacter({ name, description }) {
  const result = await query(
    'INSERT INTO characters (name, description) VALUES ($1, $2) RETURNING id, name, description',
    [name, description]
  )
  return result.rows[0] ?? null
}

/** Update an existing character row. */
export async function updateCharacter(id, { name, description }) {
  const result = await query(
    'UPDATE characters SET name = $2, description = $3 WHERE id = $1 RETURNING id, name, description',
    [id, name, description]
  )
  return result.rows[0] ?? null
}

/** Link a character to a publication (upserting the role). */
export async function linkCharacter(publicationId, characterId, role) {
  await query(
    `INSERT INTO publication_characters (publication_id, character_id, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (publication_id, character_id) DO UPDATE SET role = EXCLUDED.role`,
    [publicationId, characterId, role]
  )
}

/** Remove a character <-> publication link. */
export async function unlinkCharacter(publicationId, characterId) {
  await query(
    'DELETE FROM publication_characters WHERE publication_id = $1 AND character_id = $2',
    [publicationId, characterId]
  )
}

/** Delete a character row only when nothing else references it. */
export async function deleteOrphanCharacter(characterId) {
  await query(
    `DELETE FROM characters c
     WHERE c.id = $1
       AND NOT EXISTS (
         SELECT 1 FROM publication_characters pc WHERE pc.character_id = c.id
       )`,
    [characterId]
  )
}

/* ----------------------- content key lookups --------------------- */

/** The stored content object key for a publication id (any status). */
export async function findContentKeyById(id) {
  const result = await query(
    'SELECT content_object_key FROM publications WHERE id = $1 LIMIT 1',
    [id]
  )
  return result.rows[0]?.content_object_key ?? null
}

/** All stored content object keys for a publication's chapters / sections. */
export async function findSectionContentKeys(publicationId) {
  const result = await query(
    `SELECT content_object_key
     FROM publication_sections
     WHERE publication_id = $1 AND content_object_key IS NOT NULL`,
    [publicationId]
  )
  return result.rows.map((row) => row.content_object_key)
}

/** The stored content object key for a published publication slug. */
export async function findPublishedContentKeyBySlug(slug) {
  const result = await query(
    `SELECT content_object_key
     FROM publications
     WHERE slug = $1 AND status = 'published'
     LIMIT 1`,
    [slug]
  )
  return result.rows[0]?.content_object_key ?? null
}

/* ---------------------- chapters / sections ---------------------- */

/** Columns returned for an admin chapter / section row. */
const SECTION_COLUMNS = `
  id,
  publication_id,
  section_type,
  title,
  position,
  content_object_key,
  status,
  published_at,
  created_at,
  updated_at
`

/** Every chapter / section of a publication, in reading order. */
export async function listSections(publicationId) {
  const result = await query(
    `SELECT ${SECTION_COLUMNS}
     FROM publication_sections
     WHERE publication_id = $1
     ORDER BY position ASC, created_at ASC`,
    [publicationId]
  )
  return result.rows
}

/** One chapter / section, scoped to its publication. */
export async function findSectionById(publicationId, sectionId) {
  const result = await query(
    `SELECT ${SECTION_COLUMNS}
     FROM publication_sections
     WHERE publication_id = $1 AND id = $2
     LIMIT 1`,
    [publicationId, sectionId]
  )
  return result.rows[0] ?? null
}

/** Highest position currently used by a publication (0 when it has none). */
export async function findMaxSectionPosition(publicationId) {
  const result = await query(
    `SELECT COALESCE(MAX(position), 0)::int AS max
     FROM publication_sections
     WHERE publication_id = $1`,
    [publicationId]
  )
  return result.rows[0]?.max ?? 0
}

/** True when a position is already taken (optionally ignoring one row). */
export async function sectionPositionExists(publicationId, position, excludeId = null) {
  const result = await query(
    `SELECT 1 FROM publication_sections
     WHERE publication_id = $1 AND position = $2 AND ($3::uuid IS NULL OR id <> $3)
     LIMIT 1`,
    [publicationId, position, excludeId]
  )
  return result.rowCount > 0
}

/**
 * Insert a chapter / section. `content_object_key` starts null — the service
 * writes the content JSON to Tigris afterwards and then patches the row.
 */
export async function insertSection(data) {
  const result = await query(
    `INSERT INTO publication_sections (
       publication_id, section_type, title, position, status, published_at
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${SECTION_COLUMNS}`,
    [data.publicationId, data.sectionType, data.title, data.position, data.status, data.publishedAt]
  )
  return result.rows[0] ?? null
}

/* Maps the service-level update key to the physical column. */
const SECTION_UPDATABLE_COLUMNS = {
  title: 'title',
  position: 'position',
  status: 'status',
  contentObjectKey: 'content_object_key',
  publishedAt: 'published_at',
}

/** Patch a chapter / section. Only the keys present on `data` are written. */
export async function updateSection(sectionId, data) {
  const sets = []
  const params = []
  for (const [key, column] of Object.entries(SECTION_UPDATABLE_COLUMNS)) {
    if (data[key] === undefined) continue
    params.push(data[key])
    sets.push(`${column} = $${params.length}`)
  }
  if (!sets.length) return
  params.push(sectionId)
  await query(
    `UPDATE publication_sections SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`,
    params
  )
}

/** Delete a chapter / section row. */
export async function deleteSection(sectionId) {
  await query('DELETE FROM publication_sections WHERE id = $1', [sectionId])
}
