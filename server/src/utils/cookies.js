/**
 * Read a single cookie value from the raw `Cookie` request header.
 * Avoids pulling in `cookie-parser` for one lookup.
 *
 * @param {import('express').Request} req
 * @param {string} name
 * @returns {string|null}
 */
export function readCookie(req, name) {
  const header = req.headers?.cookie
  if (!header) return null

  for (const part of header.split(';')) {
    const sep = part.indexOf('=')
    if (sep === -1) continue
    if (part.slice(0, sep).trim() === name) {
      return decodeURIComponent(part.slice(sep + 1).trim())
    }
  }
  return null
}
