import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'anandalipi.readerTheme'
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
 * The reader theme currently applied to <html> ('light' | 'dark').
 *
 * Read-only counterpart to the hook, for places (like the publication
 * pop-ups) that just need to know which mode the site is in without
 * subscribing to or changing it.
 */
export function getActiveReaderTheme() {
  if (typeof document === 'undefined') return DEFAULT_THEME
  const current = document.documentElement.getAttribute('data-reader-theme')
  return THEMES.includes(current) ? current : DEFAULT_THEME
}

/**
 * Reader (public site) colour theme — light by default, dark optional.
 *
 * Mirrors the admin theme: the choice is persisted in localStorage and applied
 * to <html> via the `data-reader-theme` attribute, which drives the CSS
 * variable overrides in index.css.
 */
export function useReaderTheme() {
  const [theme, setTheme] = useState(readStoredTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-reader-theme', theme)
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
