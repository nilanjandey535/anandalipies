import { env } from '../config/env.js'
import * as adminAuthService from '../services/adminAuth.service.js'
import { ApiError } from '../utils/ApiError.js'
import { readCookie } from '../utils/cookies.js'

/**
 * Gate for protected admin routes.
 * Validates the session cookie against the database (unrevoked, unexpired and
 * within the idle window) and attaches the admin to the request. Renews the
 * session on success. Replies 401 for anything else.
 */
export async function requireAdmin(req, _res, next) {
  try {
    const token = readCookie(req, env.adminSession.cookieName)
    const admin = await adminAuthService.authenticateSession(token)

    if (!admin) {
      throw ApiError.unauthorized('Your session has expired. Please sign in again.')
    }

    req.admin = admin
    req.sessionToken = token
    next()
  } catch (err) {
    next(err)
  }
}
