import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

/**
 * Keyed secret used to hash OTPs. It is regenerated on every process start,
 * which is fine because the OTP store is in-memory too — a restart discards
 * every pending OTP anyway.
 */
const OTP_SECRET = randomBytes(32)

/** A 6-digit numeric code. */
const OTP_LENGTH = 6

/** Cryptographically random numeric OTP, zero-padded to OTP_LENGTH digits. */
export function generateOtp() {
  const max = 10 ** OTP_LENGTH
  return String(randomInt(0, max)).padStart(OTP_LENGTH, '0')
}

/** Random per-record salt so two records with the same OTP never collide. */
export function generateSalt() {
  return randomBytes(16).toString('hex')
}

/**
 * Hash an OTP for storage. HMAC (rather than a plain digest) means the stored
 * value is useless without the in-process secret, and the per-record salt
 * keeps identical OTPs from producing identical hashes.
 */
export function hashOtp(otp, salt) {
  return createHmac('sha256', OTP_SECRET).update(`${salt}:${otp}`).digest('hex')
}

/** Constant-time comparison of two hex-encoded hashes. */
export function hashesMatch(a, b) {
  const bufA = Buffer.from(a, 'hex')
  const bufB = Buffer.from(b, 'hex')
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}
