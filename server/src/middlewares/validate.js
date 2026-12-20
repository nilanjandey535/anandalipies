import { ApiError } from '../utils/ApiError.js'

/**
 * Validate a request part against a Zod schema and replace it with the parsed
 * (and coerced) value so downstream handlers can trust the types.
 *
 * @param {import('zod').ZodTypeAny} schema
 * @param {'query'|'body'|'params'} source
 */
export function validate(schema, source = 'query') {
  return function validateMiddleware(req, _res, next) {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      return next(
        new ApiError(400, 'VALIDATION_ERROR', 'Invalid request parameters', {
          issues: result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        })
      )
    }
    req[source] = result.data
    next()
  }
}
