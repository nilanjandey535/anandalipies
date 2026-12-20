import { query } from '../config/db.js'

/** Column list returned to callers — matches the admin_users table. */
const ADMIN_USER_COLUMNS = 'id, email, password_hash, created_at, updated_at'

/** Find an admin by email (case-insensitive — the caller lower-cases first). */
export async function findByEmail(email) {
  const sql = `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users WHERE email = $1 LIMIT 1`
  const result = await query(sql, [email])
  return result.rows[0] ?? null
}

/** Find an admin by id. */
export async function findById(id) {
  const sql = `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users WHERE id = $1 LIMIT 1`
  const result = await query(sql, [id])
  return result.rows[0] ?? null
}

/**
 * Return the administrator account. The site has a single admin, so the
 * email-less password reset uses this to resolve the account to update.
 */
export async function findFirst() {
  const sql = `SELECT ${ADMIN_USER_COLUMNS} FROM admin_users ORDER BY created_at LIMIT 1`
  const result = await query(sql)
  return result.rows[0] ?? null
}

/**
 * Insert a new admin user.
 *
 * @param {object} user
 * @param {string} user.email
 * @param {string} user.passwordHash  bcrypt hash — never the plaintext
 * @returns {Promise<object>} the inserted row
 */
export async function insert({ email, passwordHash }) {
  const sql = `
    INSERT INTO admin_users (email, password_hash)
    VALUES ($1, $2)
    RETURNING ${ADMIN_USER_COLUMNS}
  `
  const result = await query(sql, [email, passwordHash])
  return result.rows[0]
}

/**
 * Replace an admin's password hash and bump `updated_at`.
 *
 * @param {string} id
 * @param {string} passwordHash  bcrypt hash — never the plaintext
 * @returns {Promise<object|null>} the updated row
 */
export async function updatePassword(id, passwordHash) {
  const sql = `
    UPDATE admin_users
    SET password_hash = $2,
        updated_at = NOW()
    WHERE id = $1
    RETURNING ${ADMIN_USER_COLUMNS}
  `
  const result = await query(sql, [id, passwordHash])
  return result.rows[0] ?? null
}

/**
 * Replace an admin's email address and bump `updated_at`. Only called after the
 * new address has been verified, so the stored email is never left unconfirmed.
 *
 * @param {string} id
 * @param {string} email  already normalized (trimmed + lower-cased) by the caller
 * @returns {Promise<object|null>} the updated row
 */
export async function updateEmail(id, email) {
  const sql = `
    UPDATE admin_users
    SET email = $2,
        updated_at = NOW()
    WHERE id = $1
    RETURNING ${ADMIN_USER_COLUMNS}
  `
  const result = await query(sql, [id, email])
  return result.rows[0] ?? null
}
