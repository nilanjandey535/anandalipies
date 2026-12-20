import * as service from '../services/passwordReset.service.js'

/**
 * POST /api/admin/auth/forgot-password
 * Email a 6-digit OTP for the administrator account. The recipient is fixed in
 * the EmailJS template, so no address is taken from the request.
 */
export async function forgotPassword(req, res) {
  await service.requestPasswordReset()
  res.json({
    ok: true,
    message: 'A verification code has been sent to the administrator email.',
  })
}

/**
 * POST /api/admin/auth/reset-password
 * Verify the emailed OTP and set the new password.
 */
export async function resetPassword(req, res) {
  const { otp, newPassword } = req.body
  await service.resetPassword({ otp, newPassword })
  res.json({ ok: true })
}
