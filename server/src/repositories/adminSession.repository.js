import { env } from '../config/env.js'
import { query } from '../config/db.js'

/**
 * Create a new session row. `last_seen_at` starts at NOW() so the very first
 * authenticated request already falls inside the idle window.
 *
 * @param {object} session
 * @param {string} session.adminId
 * @param {string} session.tokenHash  sha256 hash of the raw token — never the token
 * @param {Date} session.expiresAt    absolute expiry (now + ADMIN_SESSION_ABSOLUTE_HOURS)
 * @returns {Promise<object>} the inserted row
 */
export async function create({ adminId, tokenHash, expiresAt }) {
  const sql = `
    INSERT INTO admin_sessions (admin_id, token_hash, expires_at, last_seen_at)
    VALUES ($1, $2, $3, NOW())
    RETURNING id, admin_id, created_at, expires_at, last_seen_at
  `
  const result = await query(sql, [adminId, tokenHash, expiresAt])
  return result.rows[0]
}

/**
 * Find a session that is currently usable:
 *   - not revoked,
 *   - not past its absolute expiry, and
 *   - seen within the idle window.
 *
 * The idle window is passed to `make_interval`, so the value stays a bound
 * parameter — nothing is interpolated into the SQL string.
 *
 * @param {string} tokenHash
 * @returns {Promise<{id: string, admin_id: string}|null>}
 */
export async function findActiveByTokenHash(tokenHash) {
  const sql = `
    SELECT id, admin_id
    FROM admin_sessions
    WHERE token_hash = $1
      AND revoked_at IS NULL
      AND expires_at > NOW()
      AND last_seen_at > NOW() - make_interval(mins => $2)
    LIMIT 1
  `
  const result = await query(sql, [tokenHash, env.adminSession.idleMinutes])
  return result.rows[0] ?? null
}

/** Slide the idle window forward on authenticated activity. */
export async function touch(id) {
  await query('UPDATE admin_sessions SET last_seen_at = NOW() WHERE id = $1', [id])
}

/** Soft-revoke a session (logout). The row is purged later by the cleanup job. */
export async function revokeByTokenHash(tokenHash) {
  await query(
    'UPDATE admin_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
    [tokenHash]
  )
}

/**
 * Soft-revoke every active session belonging to an admin. Used after a
 * password change or reset so any session an attacker may hold is invalidated
 * and the administrator has to sign in again.
 *
 * @param {string} adminId
 * @returns {Promise<number>} number of sessions revoked
 */
export async function revokeAllForAdmin(adminId) {
  const result = await query(
    'UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = $1 AND revoked_at IS NULL',
    [adminId]
  )
  return result.rowCount
}

/**
 * Hard-delete sessions that can no longer be used — expired, idle past the
 * window, or revoked. Runs on a schedule so the table does not grow without
 * bound; the auth query already rejects stale rows in the meantime, so
 * deleting immediately on expiry is not necessary.
 *
 * @returns {Promise<number>} number of rows removed
 */
export async function deleteStale() {
  const sql = `
    DELETE FROM admin_sessions
    WHERE expires_at <= NOW()
       OR last_seen_at <= NOW() - make_interval(mins => $1)
       OR revoked_at IS NOT NULL
  `
  const result = await query(sql, [env.adminSession.idleMinutes])
  return result.rowCount
}
