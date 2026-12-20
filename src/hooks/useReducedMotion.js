import { useEffect, useState } from 'react'

/**
 * Returns true when the OS/browser has "prefers-reduced-motion: reduce" set.
 * Components that use Motion for React should read this and either skip the
 * animation entirely or use a simple opacity-only fade (no translate/scale).
 */
export function useReducedMotion() {
  const [prefersReduced, setPrefersReduced] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e) => setPrefersReduced(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return prefersReduced
}
