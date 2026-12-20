/**
 * Wrap an async (or sync) route handler so rejected promises are forwarded
 * to the central error handler instead of crashing the process.
 */
export function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}
