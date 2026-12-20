import { ApiError } from '../utils/ApiError.js'

/** Catch-all for unmatched routes → 404 in the standard error envelope. */
export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`))
}
