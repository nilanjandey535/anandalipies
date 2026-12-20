import * as sessionRepository from '../repositories/adminSession.repository.js'
import * as userRepository from '../repositories/adminUser.repository.js'
import { ApiError } from '../utils/ApiError.js'
import { hashPassword } from './adminAuth.service.js'
import { sendOtpEmail } from './email.service.js'
import { issueOtp, verifyOtp, OTP_TTL_MS } from './otp.service.js'

const EXPIRES_IN_MINUTES = Math.round(OTP_TTL_MS / 60_000)

/**
 * Start a password reset: generate an OTP for the administrator account and
 * email it. The recipient is fixed in the EmailJS template, so no address is
 * collected or passed from here.
 *
 * @returns {Promise<{ sent: boolean }>}
 */
export async function requestPasswordReset() {
  const admin = await userRepository.findFirst()
  if (!admin) return { sent: false }

  const { otp } = issueOtp(admin.email)
  await sendOtpEmail({ otp, expiresInMinutes: EXPIRES_IN_MINUTES })
  return { sent: true }
}

/**
 * Complete a password reset: verify the emailed OTP (single-use — it is
 * deleted from memory on success), store the new password hash, then revoke
 * every session for the account so any previously issued session is unusable.
 *
 * If the wrong-code limit is reached, the OTP is invalidated and a fresh code
 * is emailed automatically before the error is returned.
 *
 * @param {object} params
 * @param {string} params.otp
 * @param {string} params.newPassword
 */
export async function resetPassword({ otp, newPassword }) {
  const admin = await userRepository.findFirst()

  if (!admin) {
    // Same code as a wrong OTP so the endpoint does not confirm account existence.
    throw new ApiError(400, 'OTP_INVALID', 'The OTP you entered is incorrect.')
  }

  try {
    verifyOtp(admin.email, otp)
  } catch (error) {
    if (error?.code === 'OTP_ATTEMPTS_EXCEEDED') {
      // The wrong-code limit was hit and the record was destroyed. Send a fresh
      // code straight away so the admin can retry from the same screen.
      const { otp: newOtp } = issueOtp(admin.email)
      await sendOtpEmail({ otp: newOtp, expiresInMinutes: EXPIRES_IN_MINUTES })
      throw new ApiError(
        400,
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many incorrect attempts. A new code has been sent to the administrator email.'
      )
    }
    throw error
  }

  await userRepository.updatePassword(admin.id, await hashPassword(newPassword))
  await sessionRepository.revokeAllForAdmin(admin.id)
  return { ok: true }
}
