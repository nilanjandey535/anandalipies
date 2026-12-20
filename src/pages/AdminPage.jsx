import { useCallback, useState } from 'react'

import '../components/admin/admin.css'
import AdminLogin from '../components/admin/AdminLogin'
import AdminLayout from '../components/admin/AdminLayout'
import { useAdminAuth } from '../hooks/useAdminAuth'
import { useAdminTheme } from '../hooks/useAdminTheme'

/** Shown while the initial session probe (GET /admin/auth/me) is in flight. */
function AdminSplash() {
  return (
    <div className="admin-splash">
      <span className="admin-splash__spinner" aria-hidden="true" />
      <p role="status">Restoring your session…</p>
    </div>
  )
}

/**
 * Admin area — a completely separate experience from the public site
 * (its own light/dark theme, sidebar shell and dashboard; no public
 * Header/Footer).
 *
 * Reached via /admin. The session cookie decides which view shows:
 *   - no valid session → AdminLogin
 *   - valid session    → AdminLayout + AdminDashboard
 */
export default function AdminPage() {
  const { admin, status, login, logout, refresh } = useAdminAuth()
  const { theme, toggleTheme } = useAdminTheme()
  /* A message handed to the sign-in screen after a deliberate sign-out (e.g.
     the password change that revokes every session). */
  const [notice, setNotice] = useState(null)

  const handleLogout = useCallback(
    async (message) => {
      setNotice(typeof message === 'string' ? message : null)
      await logout()
    },
    [logout]
  )

  return (
    <div className="admin-root" data-admin-theme={theme}>
      {status === 'checking' && <AdminSplash />}
      {status === 'anonymous' && (
        <AdminLogin onLogin={login} theme={theme} onToggleTheme={toggleTheme} notice={notice} />
      )}
      {status === 'authenticated' && (
        <AdminLayout
          admin={admin}
          onLogout={handleLogout}
          onEmailChanged={refresh}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      )}
    </div>
  )
}
