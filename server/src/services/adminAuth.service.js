import bcrypt from 'bcryptjs'

import { env, isProd } from '../config/env.js'
import * as sessionRepository from '../repositories/adminSession.repository.js'
import * as userRepository from '../repositories/adminUser.repository.js'
import { ApiError } from '../utils/ApiError.js'
import { generateSessionToken, hashSessionToken } from '../utils/sessionToken.js'

const BCRYPT_ROUNDS = 12

/**
 * A real bcrypt hash of a random string. Compared against when the email is
 * unknown so that a wrong email costs the same time as a wrong password,
 * which keeps the endpoint from leaking which accounts exist.
 */
const TIMING_EQUALIZER = bcrypt.hashSync(generateSessionToken(), BCRYPT_ROUNDS)

/** Hash a plaintext password for storage. Used by the create-admin CLI. */
export function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS)
}

/**
 * Verify email + password and, on success, open a new server-side session.
 * Failures always use the same generic error so the endpoint cannot be used to
 * discover which emails exist.
 *
 * @param {object} credentials
 * @param {string} credentials.email
 * @param {string} credentials.password
 * @returns {Promise<{ token: string, admin: { id: string, email: string } }>}
 */
export async function login({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase()
  const user = await userRepository.findByEmail(normalizedEmail)

  const passwordOk = await bcrypt.compare(
    String(password),
    user?.password_hash ?? TIMING_EQUALIZER
  )

  if (!user || !passwordOk) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.')
  }

  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + env.adminSession.absoluteHours * 60 * 60 * 1000)

  await sessionRepository.create({
    adminId: user.id,
    tokenHash: hashSessionToken(token),
    expiresAt,
  })

  return { token, admin: { id: user.id, email: user.email } }
}

/**
 * Validate a raw session token and return the owning admin, renewing the
 * session (sliding `last_seen_at`) on every authenticated request — subject to
 * the absolute expiry enforced in the query.
 *
 * @param {string|null} rawToken
 * @returns {Promise<{ id: string, email: string, sessionId: string }|null>}
 */
export async function authenticateSession(rawToken) {
  if (!rawToken) return null

  const session = await sessionRepository.findActiveByTokenHash(hashSessionToken(rawToken))
  if (!session) return null

  const user = await userRepository.findById(session.admin_id)
  if (!user) return null

  await sessionRepository.touch(session.id)

  return { id: user.id, email: user.email, sessionId: session.id }
}

/** Revoke the session behind a raw token (logout). Safe to call with no token. */
export async function logout(rawToken) {
  if (!rawToken) return
  await sessionRepository.revokeByTokenHash(hashSessionToken(rawToken))
}

/**
 * Change an admin's password. The current password must be re-entered and
 * verified before the new hash is stored. On success every session for the
 * account is revoked, so the administrator (and anyone else holding a session)
 * has to sign in again.
 *
 * @param {object} params
 * @param {string} params.adminId
 * @param {string} params.currentPassword
 * @param {string} params.newPassword
 */
export async function changePassword({ adminId, currentPassword, newPassword }) {
  const user = await userRepository.findById(adminId)
  if (!user) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.')
  }

  const currentOk = await bcrypt.compare(String(currentPassword), user.password_hash)
  if (!currentOk) {
    throw ApiError.badRequest('Current password is incorrect.')
  }

  if (String(newPassword) === String(currentPassword)) {
    throw ApiError.badRequest('New password must be different from the current password.')
  }

  await userRepository.updatePassword(adminId, await hashPassword(newPassword))
  await sessionRepository.revokeAllForAdmin(adminId)
}

/**
 * Purge admin sessions that can no longer be used — expired, idle past the
 * window, or revoked. Shares the exact delete logic with the periodic cleanup
 * job (sessionRepository.deleteStale), so both paths stay in sync.
 *
 * @returns {Promise<number>} number of rows removed
 */
export function cleanupSessions() {
  return sessionRepository.deleteStale()
}

/* ------------------------------------------------------------------ *
 * Cookie helpers — HttpOnly + Secure + SameSite
 * ------------------------------------------------------------------ */

/**
 * Options for the session cookie. `secure` is only enabled in production:
 * browsers refuse to store a Secure cookie over plain HTTP, which would break
 * local development.
 */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: env.adminSession.cookieSameSite,
    path: '/',
    maxAge: env.adminSession.absoluteHours * 60 * 60 * 1000,
  }
}

/** Same flags, minus maxAge — used when clearing the cookie on logout. */
export function clearSessionCookieOptions() {
  const options = { ...sessionCookieOptions() }
  delete options.maxAge
  return options
}
