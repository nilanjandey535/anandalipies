/**
 * Admin API client.
 *
 * Every call sends the session cookie (`credentials: 'include'`) so the
 * server-side session can be validated on protected endpoints.
 *
 * Environment variable:
 *   VITE_API_URL=http://localhost:4000   (set in .env)
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** Error carrying the backend's machine-readable code (e.g. INVALID_CREDENTIALS). */
export class AdminApiError extends Error {
  constructor(message, code, status) {
    super(message)
    this.name = 'AdminApiError'
    this.code = code
    this.status = status
  }
}

async function request(path, options = {}) {
  const { headers, ...rest } = options
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData
  const hasBody = rest.body !== undefined

  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...rest,
      headers: {
        Accept: 'application/json',
        // Let the browser set multipart/form-data (with its boundary) itself.
        ...(hasBody && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    })
  } catch {
    throw new AdminApiError('Could not reach the server. Check your connection.', 'NETWORK_ERROR', 0)
  }

  const data = await res.json().catch(() => null)

  if (!res.ok) {
    const error = data?.error
    throw new AdminApiError(
      error?.message ?? 'Request failed.',
      error?.code ?? 'REQUEST_FAILED',
      res.status
    )
  }

  return data
}

/** POST /api/admin/auth/login */
export function login(email, password) {
  return request('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

/** GET /api/admin/auth/me — null when there is no valid session. */
export function fetchMe() {
  return request('/api/admin/auth/me')
}

/** POST /api/admin/auth/logout */
export function logout() {
  return request('/api/admin/auth/logout', { method: 'POST' })
}

/**
 * POST /api/admin/auth/forgot-password — email a 6-digit OTP to the
 * administrator account. The recipient is fixed in the EmailJS template, so no
 * address is sent.
 */
export function forgotPassword() {
  return request('/api/admin/auth/forgot-password', { method: 'POST' })
}

/** POST /api/admin/auth/reset-password — verify the OTP and set a new password. */
export function resetPassword(otp, newPassword) {
  return request('/api/admin/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ otp, newPassword }),
  })
}

/** GET /api/admin/dashboard/overview */
export function fetchOverview() {
  return request('/api/admin/dashboard/overview')
}

/** PATCH /api/admin/auth/password — requires an active session. */
export function changePassword(currentPassword, newPassword) {
  return request('/api/admin/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

/**
 * POST /api/admin/auth/email/request — start an email change. Confirms the
 * current password and emails a 6-digit code to the new address.
 */
export function requestEmailChange(newEmail, currentPassword) {
  return request('/api/admin/auth/email/request', {
    method: 'POST',
    body: JSON.stringify({ newEmail, currentPassword }),
  })
}

/**
 * POST /api/admin/auth/email/confirm — verify the code sent to the new address
 * and apply the change. Resolves to `{ ok, email }`.
 */
export function confirmEmailChange(newEmail, otp) {
  return request('/api/admin/auth/email/confirm', {
    method: 'POST',
    body: JSON.stringify({ newEmail, otp }),
  })
}

/**
 * POST /api/admin/sessions/cleanup — delete expired, idle-past-window and
 * revoked rows from admin_sessions. Resolves to `{ removed }`.
 */
export function cleanupSessions() {
  return request('/api/admin/sessions/cleanup', { method: 'POST' })
}

/**
 * POST /api/admin/media — upload one image from the device.
 * The backend always stores it as a `home_gallery` asset: optimise → Tigris
 * public bucket → media_assets row. Resolves to `{ media }`.
 */
export function uploadGalleryImage(file) {
  const form = new FormData()
  form.append('file', file)
  return request('/api/admin/media', { method: 'POST', body: form })
}

/** GET /api/media?mediaType=home_gallery — assets with resolved public URLs. */
export function listGalleryMedia({ limit = 15, cursor } = {}) {
  const params = new URLSearchParams({ mediaType: 'home_gallery', limit: String(limit) })
  if (cursor) params.set('cursor', cursor)
  return request(`/api/media?${params.toString()}`)
}

/**
 * DELETE /api/admin/media/:id — delete an image's media_assets row. The stored
 * file is left in the public bucket. Resolves to `{ media }`.
 */
export function deleteGalleryMedia(id) {
  return request(`/api/admin/media/${id}`, { method: 'DELETE' })
}

/* ------------------------------------------------------------------ *
 * Publications (authoring) — the Plate document is stored server-side.
 * ------------------------------------------------------------------ */

/**
 * GET /api/admin/publications — publications, newest first.
 * Pass `type` to filter server-side and `cursor` for the next page.
 */
export function listPublications({ type, limit = 50, cursor } = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (type) params.set('type', type)
  if (cursor) params.set('cursor', cursor)
  return request(`/api/admin/publications?${params.toString()}`)
}

/**
 * GET /api/admin/publications/search — quick search across every publication
 * (any status), matching title / description / excerpt / genre / tag names.
 * Pass `type` to narrow to one type and `cursor` for the next page.
 */
export function searchPublications({ q, type, limit = 20, cursor } = {}) {
  const params = new URLSearchParams({ q, limit: String(limit) })
  if (type) params.set('type', type)
  if (cursor) params.set('cursor', cursor)
  return request(`/api/admin/publications/search?${params.toString()}`)
}

/**
 * POST /api/admin/publications — create a publication and store its content.
 * `payload.content` is the Plate/Slate JSON value (array of nodes).
 */
export function createPublication(payload) {
  return request('/api/admin/publications', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** GET /api/admin/publications/:id/content — the stored Plate document. */
export function fetchPublicationContent(id) {
  return request(`/api/admin/publications/${id}/content`)
}

/**
 * PATCH /api/admin/publications/:id — update a publication's details.
 * Only the keys sent are changed; content is never touched here.
 */
export function updatePublication(id, payload) {
  return request(`/api/admin/publications/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

/** GET /api/admin/publications/:id/characters — story / novel characters. */
export function listPublicationCharacters(id) {
  return request(`/api/admin/publications/${id}/characters`)
}

/** PUT /api/admin/publications/:id/characters — replace the character list. */
export function savePublicationCharacters(id, characters) {
  return request(`/api/admin/publications/${id}/characters`, {
    method: 'PUT',
    body: JSON.stringify({ characters }),
  })
}

/** DELETE /api/admin/publications/:id — delete an entire publication. */
export function deletePublication(id) {
  return request(`/api/admin/publications/${id}`, { method: 'DELETE' })
}

/* ------------------------------------------------------------------ *
 * Chapters (novels) / sections (articles) — each has its own document.
 * ------------------------------------------------------------------ */

/** GET /api/admin/publications/:id/sections — chapters / sections in order. */
export function listPublicationSections(id) {
  return request(`/api/admin/publications/${id}/sections`)
}

/**
 * POST /api/admin/publications/:id/sections — create a chapter / section.
 * `payload` = { title, position (number), status, content }.
 */
export function createPublicationSection(id, payload) {
  return request(`/api/admin/publications/${id}/sections`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/**
 * PATCH /api/admin/publications/:id/sections/:sectionId — update a chapter /
 * section's title, number, status and/or content.
 */
export function updatePublicationSection(id, sectionId, payload) {
  return request(`/api/admin/publications/${id}/sections/${sectionId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

/** DELETE /api/admin/publications/:id/sections/:sectionId */
export function deletePublicationSection(id, sectionId) {
  return request(`/api/admin/publications/${id}/sections/${sectionId}`, { method: 'DELETE' })
}

/** GET /api/admin/publications/:id/sections/:sectionId/content — the document. */
export function fetchPublicationSectionContent(id, sectionId) {
  return request(`/api/admin/publications/${id}/sections/${sectionId}/content`)
}

/**
 * POST /api/admin/publications/cover — upload a publication cover image.
 * The backend optimises it, stores it in the public bucket and records it in
 * media_assets with `media_type = cover`. Resolves to `{ media }`; pass
 * `media.id` as `coverMediaId` when creating the publication.
 */
export function uploadPublicationCover(file) {
  const form = new FormData()
  form.append('file', file)
  return request('/api/admin/publications/cover', { method: 'POST', body: form })
}

/** GET /api/admin/genres */
export function listGenres() {
  return request('/api/admin/genres')
}

/** POST /api/admin/genres — returns the existing or newly created genre. */
export function createGenre(name) {
  return request('/api/admin/genres', { method: 'POST', body: JSON.stringify({ name }) })
}

/** GET /api/admin/tags */
export function listTags() {
  return request('/api/admin/tags')
}

/** POST /api/admin/tags — returns the existing or newly created tag. */
export function createTag(name) {
  return request('/api/admin/tags', { method: 'POST', body: JSON.stringify({ name }) })
}

/* ------------------------------------------------------------------ *
 * Reviews — moderation of reader reviews and replies.
 * ------------------------------------------------------------------ */

/**
 * GET /api/admin/reviews — every review (any status), newest first.
 * `status` = all | pending | published; pass `type` to filter by publication
 * type, `publicationId` to restrict to one publication, and `cursor` for the
 * next page.
 */
export function listReviews({ status = 'all', type, publicationId, limit = 20, cursor } = {}) {
  const params = new URLSearchParams({ status, limit: String(limit) })
  if (type) params.set('type', type)
  if (publicationId) params.set('publicationId', publicationId)
  if (cursor) params.set('cursor', cursor)
  return request(`/api/admin/reviews?${params.toString()}`)
}

/**
 * GET /api/admin/review-replies — replies (any status), newest first.
 * Pass `publicationId` to restrict to one publication and `cursor` for the
 * next page.
 */
export function listReviewReplies({ publicationId, status = 'all', limit = 20, cursor } = {}) {
  const params = new URLSearchParams({ status, limit: String(limit) })
  if (publicationId) params.set('publicationId', publicationId)
  if (cursor) params.set('cursor', cursor)
  return request(`/api/admin/review-replies?${params.toString()}`)
}

/** PATCH /api/admin/reviews/:id — approve (true) or hide (false) a review. */
export function setReviewPublished(id, isPublished) {
  return request(`/api/admin/reviews/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPublished }),
  })
}

/** DELETE /api/admin/reviews/:id — delete a review (its replies cascade). */
export function deleteReview(id) {
  return request(`/api/admin/reviews/${id}`, { method: 'DELETE' })
}

/**
 * POST /api/admin/reviews/:id/replies — post a reply as the site owner.
 * The reply is signed "Author", published immediately (no approval) and can
 * later be hidden or deleted like any other reply.
 */
export function createAuthorReply(reviewId, replyText) {
  return request(`/api/admin/reviews/${reviewId}/replies`, {
    method: 'POST',
    body: JSON.stringify({ replyText }),
  })
}

/** PATCH /api/admin/review-replies/:id — approve (true) or hide (false) a reply. */
export function setReviewReplyPublished(id, isPublished) {
  return request(`/api/admin/review-replies/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPublished }),
  })
}

/** DELETE /api/admin/review-replies/:id — delete a reply. */
export function deleteReviewReply(id) {
  return request(`/api/admin/review-replies/${id}`, { method: 'DELETE' })
}
