import './OpeningOverlay.css'

/**
 * OpeningOverlay
 *
 * Full-screen veil with a spinner, shown only while a publication pop-up is
 * still being prepared (for example, its full record is being fetched).
 * It mirrors the search page's "Opening…" indicator so that a slow open looks
 * the same everywhere; fast opens never get to show it.
 */
export default function OpeningOverlay({ label = 'Opening…' }) {
  return (
    <div className="opening-overlay" role="status" aria-live="polite">
      <div className="opening-overlay__card">
        <span className="opening-overlay__spinner" aria-hidden="true" />
        {label}
      </div>
    </div>
  )
}
