import bcrypt from 'bcryptjs'

import * as userRepository from '../repositories/adminUser.repository.js'
import { ApiError } from '../utils/ApiError.js'
import { sendOtpEmail } from './email.service.js'
import { issueOtp, verifyOtp, OTP_TTL_MS } from './otp.service.js'

const EXPIRES_IN_MINUTES = Math.round(OTP_TTL_MS / 60_000)

/** Load the signed-in admin or fail as an expired session. */
async function loadAdmin(adminId) {
  const admin = await userRepository.findById(adminId)
  if (!admin) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.')
  }
  return admin
}

function normalizeEmail(email) {
  return String(email).trim().toLowerCase()
}

/**
 * Reject a target address that is either the current one or already used by
 * another account. Called both when the code is requested and when it is
 * confirmed, so no one can claim an address that appeared in between.
 */
async function assertEmailAvailable(normalized, currentEmail) {
  if (normalized === currentEmail) {
    throw ApiError.badRequest('That is already your current email address.')
  }
  const existing = await userRepository.findByEmail(normalized)
  if (existing) {
    throw new ApiError(409, 'EMAIL_IN_USE', 'That email address is already in use.')
  }
}

/**
 * Step 1–3 of the email-change workflow: confirm the administrator's identity
 * with their current password, then email a verification code to the *new*
 * address. The stored email is not touched here.
 *
 * @param {object} params
 * @param {string} params.adminId
 * @param {string} params.newEmail
 * @param {string} params.currentPassword
 * @returns {Promise<{ sent: boolean }>}
 */
export async function requestEmailChange({ adminId, newEmail, currentPassword }) {
  const admin = await loadAdmin(adminId)
  const normalized = normalizeEmail(newEmail)

  const passwordOk = await bcrypt.compare(String(currentPassword), admin.password_hash)
  if (!passwordOk) {
    throw ApiError.badRequest('Current password is incorrect.')
  }

  await assertEmailAvailable(normalized, admin.email)

  const { otp } = issueOtp(normalized)
  await sendOtpEmail({ otp, expiresInMinutes: EXPIRES_IN_MINUTES })
  return { sent: true }
}

/**
 * Step 4–6: verify the code, then — and only then — update admin_users.
 *
 * @param {object} params
 * @param {string} params.adminId
 * @param {string} params.newEmail
 * @param {string} params.otp
 * @returns {Promise<{ email: string }>}
 */
export async function confirmEmailChange({ adminId, newEmail, otp }) {
  const admin = await loadAdmin(adminId)
  const normalized = normalizeEmail(newEmail)

  await assertEmailAvailable(normalized, admin.email)

  // Single-use: the OTP is deleted from memory once it matches.
  verifyOtp(normalized, otp)

  await userRepository.updateEmail(admin.id, normalized)

  return { email: normalized }
}
