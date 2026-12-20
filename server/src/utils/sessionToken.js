import { createHash, randomBytes } from 'node:crypto'

/**
 * Generate a cryptographically random session token.
 * 32 bytes → a 43-char base64url string, safe to place in a cookie.
 */
export function generateSessionToken() {
  return randomBytes(32).toString('base64url')
}

/**
 * Hash a raw session token for storage. Only the hash is ever persisted, so a
 * database leak does not expose usable session tokens.
 *
 * SHA-256 (a fast, deterministic digest) is the right choice here: the token is
 * already high-entropy random, so a slow password KDF adds no security value
 * and would only slow down every authenticated request.
 */
export function hashSessionToken(rawToken) {
  return createHash('sha256').update(String(rawToken)).digest('hex')
}
