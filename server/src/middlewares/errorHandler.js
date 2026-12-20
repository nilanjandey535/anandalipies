import { isProd } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

// PostgreSQL SQLSTATE → HTTP status for client-correctable errors.
const PG_STATUS = {
  23505: 409, // unique_violation
  23503: 400, // foreign_key_violation
  23514: 400, // check_violation
  23502: 400, // not_null_violation
  '22P02': 400, // invalid_text_representation
}

const CONNECTION_ERRORS = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EPIPE',
])

/**
 * Central error handler. Always responds with:
 *   { error: { code, message, details? } }
 */
// eslint-disable-next-line no-unused-vars -- Express requires the 4-arg signature
export function errorHandler(err, _req, res, _next) {
  let status
  let code
  let message
  let details

  if (err instanceof ApiError) {
    ;({ status, code, message, details } = err)
  } else if (err?.type === 'entity.parse.failed') {
    status = 400
    code = 'INVALID_JSON'
    message = 'Request body contains invalid JSON.'
  } else if (err?.code && PG_STATUS[err.code]) {
    status = PG_STATUS[err.code]
    code = 'DATABASE_ERROR'
    message = 'The request could not be completed because of a data constraint.'
    details = isProd ? undefined : { pgCode: err.code, detail: err.detail }
  } else if (err?.code && CONNECTION_ERRORS.has(err.code)) {
    status = 503
    code = 'DATABASE_UNAVAILABLE'
    message = 'Database is temporarily unavailable. Please try again shortly.'
  } else {
    status = 500
    code = 'INTERNAL_ERROR'
    message = 'Internal server error'
  }

  if (status >= 500) {
    console.error('[error]', err)
  }

  const body = { error: { code, message } }
  if (details) body.error.details = details
  if (!isProd && status >= 500 && err?.stack) body.error.stack = err.stack

  res.status(status).json(body)
}
