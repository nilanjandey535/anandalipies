import { useEffect, useRef } from 'react'

/**
 * “Return to origin” helpers.
 *
 * Whenever a part of the site opens *over* or *instead of* another view — a
 * pop-up, a lightbox, a reader, a search overlay, or a dedicated admin page —
 * closing it should put the user back exactly where they were: same scroll
 * position, and keyboard focus on the item that opened it.
 */

/** Snapshot the current focus + scroll so a view can hand the user back here. */
export function captureOrigin() {
  return {
    focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  }
}

/** Send the user back to a captured origin (focus first, then the scroll). */
export function restoreOrigin(origin) {
  if (!origin) return
  if (origin.focus && origin.focus.isConnected) {
    /* preventScroll keeps the focus from jumping before we set the offset. */
    origin.focus.focus({ preventScroll: true })
  }
  requestAnimationFrame(() => window.scrollTo(origin.scrollX ?? 0, origin.scrollY ?? 0))
}

/**
 * Put the user back where they were when a pop-up or a dedicated view closes.
 *
 * Call it from a component that is mounted only while the part is open (a modal
 * body, a lightbox, a reader), or pass `active` to gate an overlay that stays
 * mounted. The origin is captured when it opens and restored when it closes.
 */
export function useReturnFocus(active = true) {
  const originRef = useRef(null)

  useEffect(() => {
    if (!active) return undefined
    originRef.current = captureOrigin()
    return () => {
      const origin = originRef.current
      originRef.current = null
      restoreOrigin(origin)
    }
  }, [active])
}
