import { env } from '../config/env.js'
import * as service from '../services/adminAuth.service.js'
import { readCookie } from '../utils/cookies.js'

/** POST /api/admin/auth/login */
export async function login(req, res) {
  const { email, password } = req.body
  const { token, admin } = await service.login({ email, password })

  res.cookie(env.adminSession.cookieName, token, service.sessionCookieOptions())
  res.json({ admin })
}

/** POST /api/admin/auth/logout — idempotent; safe even with an expired session. */
export async function logout(req, res) {
  const token = readCookie(req, env.adminSession.cookieName)
  await service.logout(token)

  res.clearCookie(env.adminSession.cookieName, service.clearSessionCookieOptions())
  res.json({ ok: true })
}

/** GET /api/admin/auth/me — requires a valid session (see requireAdmin). */
export async function me(req, res) {
  res.json({ admin: { id: req.admin.id, email: req.admin.email } })
}

/** PATCH /api/admin/auth/password — requires a valid session. */
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body
  await service.changePassword({ adminId: req.admin.id, currentPassword, newPassword })

  // Every session was revoked server-side, so clear the cookie and tell the
  // client to send the administrator back to the sign-in screen.
  res.clearCookie(env.adminSession.cookieName, service.clearSessionCookieOptions())
  res.json({ ok: true, signedOut: true })
}

/** POST /api/admin/sessions/cleanup — purge expired/idle/revoked sessions. */
export async function cleanupSessions(_req, res) {
  const removed = await service.cleanupSessions()
  res.json({ removed })
}
