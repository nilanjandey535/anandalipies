import { ApiError } from '../utils/ApiError.js'
import { generateOtp, generateSalt, hashOtp, hashesMatch } from '../utils/otp.js'

/**
 * Pending OTPs, keyed by identifier (an email or phone number). Only a hash of
 * the code plus its expiry is ever kept — the plaintext OTP is returned once
 * to the caller for delivery and then forgotten.
 *
 * Storage is process-local memory on purpose: OTPs are short-lived and there
 * is no need to persist them.
 */
const store = new Map()

/** A generated OTP is valid for exactly 10 minutes. */
export const OTP_TTL_MS = 10 * 60 * 1000

/** Wrong guesses allowed before the record is invalidated. */
const MAX_ATTEMPTS = 3

function normalize(identifier) {
  return String(identifier).trim().toLowerCase()
}

function isExpired(record, now = Date.now()) {
  return record.expiresAt <= now
}

/**
 * Delete every expired record and report how many were removed. Runs lazily on
 * each issue and periodically from the sweeper in server.js, so an OTP that is
 * never verified still disappears after its 10-minute window.
 */
export function pruneExpired(now = Date.now()) {
  let removed = 0
  for (const [identifier, record] of store) {
    if (isExpired(record, now)) {
      store.delete(identifier)
      removed += 1
    }
  }
  return removed
}

/**
 * Create (or replace) the OTP for an identifier and return the plaintext code
 * so the caller can deliver it. Only the hash and expiry are stored.
 *
 * @param {string} identifier email or phone number the OTP belongs to
 * @returns {{ otp: string, expiresAt: number, ttlMs: number }}
 */
export function issueOtp(identifier) {
  const key = normalize(identifier)
  pruneExpired()

  const otp = generateOtp()
  const salt = generateSalt()
  const now = Date.now()

  store.set(key, {
    hash: hashOtp(otp, salt),
    salt,
    attempts: 0,
    createdAt: now,
    expiresAt: now + OTP_TTL_MS,
  })

  return { otp, expiresAt: now + OTP_TTL_MS, ttlMs: OTP_TTL_MS }
}

/**
 * Verify an OTP for an identifier.
 *
 * - unknown / expired → rejected (expired records are deleted on the spot)
 * - wrong code → counted; after MAX_ATTEMPTS the record is deleted
 * - correct code → the record is deleted immediately (single-use)
 *
 * @param {string} identifier
 * @param {string} otp
 * @returns {{ verified: true }}
 */
export function verifyOtp(identifier, otp) {
  const key = normalize(identifier)
  const record = store.get(key)

  if (!record) {
    throw new ApiError(400, 'OTP_NOT_FOUND', 'No OTP found for this account, or it has already expired.')
  }

  if (isExpired(record)) {
    store.delete(key)
    throw new ApiError(400, 'OTP_EXPIRED', 'This OTP has expired. Please request a new one.')
  }

  if (!hashesMatch(record.hash, hashOtp(String(otp), record.salt))) {
    record.attempts += 1
    if (record.attempts >= MAX_ATTEMPTS) {
      store.delete(key)
      // Distinct code so callers can react (e.g. auto-send a fresh OTP).
      throw new ApiError(400, 'OTP_ATTEMPTS_EXCEEDED', 'Too many incorrect attempts. Please request a new OTP.')
    }
    throw new ApiError(400, 'OTP_INVALID', 'The OTP you entered is incorrect.')
  }

  // Success — the code is single-use, so remove it from memory right away.
  store.delete(key)
  return { verified: true }
}
