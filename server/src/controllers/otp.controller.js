import { isProd } from '../config/env.js'
import * as service from '../services/otp.service.js'

/**
 * POST /api/otp/request
 * Generate a 6-digit OTP for the identifier and store its hash in memory.
 */
export function requestOtp(req, res) {
  const { identifier } = req.body
  const { otp, expiresAt, ttlMs } = service.issueOtp(identifier)

  // No email / SMS provider is wired up yet. Outside production the code is
  // returned so the flow can be exercised locally; production never leaks it.
  res.json({
    sent: true,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds: Math.round(ttlMs / 1000),
    ...(isProd ? {} : { otp }),
  })
}

/**
 * POST /api/otp/verify
 * Verify an OTP. A valid code is deleted from memory on success.
 */
export function verifyOtp(req, res) {
  const { identifier, otp } = req.body
  service.verifyOtp(identifier, otp)
  res.json({ verified: true })
}
