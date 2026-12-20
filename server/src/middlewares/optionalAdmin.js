import { env } from '../config/env.js'
import * as adminAuthService from '../services/adminAuth.service.js'
import { readCookie } from '../utils/cookies.js'

/**
 * Best-effort admin detection for otherwise-public routes.
 *
 * A valid session cookie attaches `req.admin`; anything else (missing, expired
 * or revoked session) is ignored so the route keeps working for anonymous
 * readers. Used to recognise content the site owner writes while browsing the
 * reader site, so it can be marked as "Author" and published immediately.
 */
export async function optionalAdmin(req, _res, next) {
  try {
    const token = readCookie(req, env.adminSession.cookieName)
    const admin = await adminAuthService.authenticateSession(token)
    if (admin) req.admin = admin
  } catch {
    // Never let session probing break a public route.
  }
  next()
}
