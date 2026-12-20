import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'anandalipi.adminTheme'
const THEMES = ['light', 'dark']
const DEFAULT_THEME = 'light'

function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return THEMES.includes(stored) ? stored : DEFAULT_THEME
  } catch {
    // localStorage may be unavailable (e.g. private mode) — fall back to default.
    return DEFAULT_THEME
  }
}

/**
 * Admin colour theme — light by default, dark optional.
 *
 * The choice is persisted in localStorage and handed to the admin root,
 * which applies it via the `data-admin-theme` attribute that drives the
 * CSS variable overrides in admin.css.
 */
export function useAdminTheme() {
  const [theme, setTheme] = useState(readStoredTheme)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Ignore — the theme simply won't persist across reloads.
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  return { theme, toggleTheme }
}
