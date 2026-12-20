import { useState } from 'react'

import { cleanupSessions } from '../../lib/adminApi'

/**
 * "Sessions" section — a manual trigger for the same purge that runs on a
 * schedule in server.js. Clicking the button deletes every admin_sessions row
 * that can no longer be used:
 *   - expired (expires_at <= NOW()),
 *   - idle past the window (last_seen_at <= NOW() - 30 minutes), or
 *   - revoked (revoked_at IS NOT NULL).
 *
 * The current session is active, so it is never affected.
 */
export default function AdminSessions() {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleCleanup() {
    setBusy(true)
    setStatus(null)
    try {
      const { removed } = await cleanupSessions()
      setStatus({
        type: 'ok',
        message: removed
          ? `Removed ${removed} expired session${removed === 1 ? '' : 's'}.`
          : 'No expired sessions to remove — the table is already clean.',
      })
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not clean up sessions.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-panel admin-form">
      <h2 className="admin-panel__title">Expired sessions</h2>
      <p className="admin-form__hint">
        Deletes rows in <code>admin_sessions</code> that are expired, idle past
        30 minutes, or revoked. Your current session stays signed in.
      </p>

      <div className="admin-form__body">
        {status && (
          <p
            className={`admin-alert admin-alert--${status.type}`}
            role={status.type === 'error' ? 'alert' : 'status'}
          >
            {status.message}
          </p>
        )}

        <button className="admin-btn admin-btn--primary" type="button" onClick={handleCleanup} disabled={busy}>
          {busy ? 'Cleaning up…' : 'Delete expired sessions'}
        </button>
      </div>
    </div>
  )
}
