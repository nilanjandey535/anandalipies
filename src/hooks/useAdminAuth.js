import { useCallback, useEffect, useState } from 'react'

import * as adminApi from '../lib/adminApi'

/**
 * Admin authentication state.
 *
 * On mount it asks the API who we are (`GET /admin/auth/me`), which validates
 * the HttpOnly session cookie server-side. `status` is therefore:
 *   - 'checking'      → initial session probe in flight
 *   - 'authenticated' → valid session; `admin` is populated
 *   - 'anonymous'     → no session; show the login form
 */
export function useAdminAuth() {
  const [state, setState] = useState({ admin: null, status: 'checking' })

  useEffect(() => {
    let cancelled = false

    adminApi
      .fetchMe()
      .then((data) => {
        if (!cancelled) setState({ admin: data.admin, status: 'authenticated' })
      })
      .catch(() => {
        if (!cancelled) setState({ admin: null, status: 'anonymous' })
      })

    return () => { cancelled = true }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await adminApi.login(email, password)
    setState({ admin: data.admin, status: 'authenticated' })
    return data.admin
  }, [])

  const logout = useCallback(async () => {
    try {
      await adminApi.logout()
    } catch {
      // Clear the client state regardless — the cookie is cleared server-side
      // when reachable, and the next request will 401 anyway.
    }
    setState({ admin: null, status: 'anonymous' })
  }, [])

  /** Re-read the signed-in admin (e.g. after an email change). */
  const refresh = useCallback(async () => {
    try {
      const data = await adminApi.fetchMe()
      setState({ admin: data.admin, status: 'authenticated' })
    } catch {
      setState({ admin: null, status: 'anonymous' })
    }
  }, [])

  return { ...state, login, logout, refresh }
}
