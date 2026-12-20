import app from './app.js'
import { pool } from './config/db.js'
import { env } from './config/env.js'
import { deleteStale } from './repositories/adminSession.repository.js'
import { pruneExpired } from './services/otp.service.js'

const server = app.listen(env.port, () => {
  console.log(`Anandalipi API listening on http://localhost:${env.port} (${env.nodeEnv})`)
})

// Non-fatal connectivity check so a bad DATABASE_URL shows up immediately.
pool
  .query('SELECT 1')
  .then(() => console.log('[db] connection OK'))
  .catch((err) => console.error('[db] connection failed:', err.message))

/**
 * Periodic purge of admin sessions that can no longer be used (expired, idle
 * past the window, or revoked). The auth query already rejects them, so this
 * only keeps the table small — interval comes from ADMIN_SESSION_CLEANUP_MINUTES.
 */
const cleanupTimer = setInterval(() => {
  deleteStale()
    .then((count) => {
      if (count) console.log(`[admin-sessions] removed ${count} stale session(s)`)
    })
    .catch((err) => console.error('[admin-sessions] cleanup failed:', err.message))
}, env.adminSession.cleanupMinutes * 60 * 1000)
cleanupTimer.unref()

/**
 * Periodic sweep of the in-memory OTP store: any code not verified within its
 * 10-minute window is deleted here, so unused OTPs never linger.
 */
const otpCleanupTimer = setInterval(() => {
  const removed = pruneExpired()
  if (removed) console.log(`[otp] removed ${removed} expired OTP(s)`)
}, 60 * 1000)
otpCleanupTimer.unref()

function shutdown(signal) {
  console.log(`\n${signal} received — shutting down…`)
  clearInterval(cleanupTimer)
  clearInterval(otpCleanupTimer)
  server.close(async () => {
    try {
      await pool.end()
    } catch {
      // ignore — we are exiting anyway
    }
    process.exit(0)
  })
  // Force-exit if connections refuse to drain.
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
