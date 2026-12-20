import emailjs from '@emailjs/nodejs'

import { env, isProd } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

/** True once a service ID, template ID and public key are all present. */
function isConfigured() {
  return Boolean(env.emailjs.serviceId && env.emailjs.templateId && env.emailjs.publicKey)
}

/**
 * Send the OTP verification code through EmailJS.
 *
 * The EmailJS template owns the recipient ("To Email") and the design; the
 * backend only fills the two variables it expects: `{{otp}}` and
 * `{{expiry_minutes}}`. No address is passed from here — the recipient is never
 * taken from admin_users.email, so mail only ever goes to the address fixed in
 * the template.
 *
 * In development, when EmailJS is not configured the send is skipped (and
 * logged) rather than failing, so local flows still work; in production a
 * missing configuration is a hard error.
 *
 * @param {object} params
 * @param {string} params.otp                the 6-digit code to deliver
 * @param {number} params.expiresInMinutes   validity window, shown in the mail
 * @returns {Promise<{ id: string|null, skipped?: boolean }>}
 */
export async function sendOtpEmail({ otp, expiresInMinutes }) {
  if (!isConfigured()) {
    if (isProd) {
      throw new ApiError(500, 'EMAIL_NOT_CONFIGURED', 'Email delivery is not configured.')
    }
    console.warn(`[email] EmailJS is not configured — the OTP email was not sent. Code: ${otp}`)
    return { id: null, skipped: true }
  }

  try {
    const res = await emailjs.send(
      env.emailjs.serviceId,
      env.emailjs.templateId,
      { otp, expiry_minutes: expiresInMinutes },
      {
        publicKey: env.emailjs.publicKey,
        ...(env.emailjs.privateKey ? { privateKey: env.emailjs.privateKey } : {}),
      },
    )
    return { id: res?.text || (res?.status ? String(res.status) : null) }
  } catch {
    throw new ApiError(502, 'EMAIL_SEND_FAILED', 'Could not send the email. Please try again.')
  }
}
