import './BookCoverPlaceholder.css'

/**
 * Blank book-cover placeholder.
 *
 * Rendered wherever a book / story / article has no cover image, so
 * only author-supplied artwork is ever shown. Style matches the
 * poetry library's "BOOK COVER ✦" tile.
 */
export default function BookCoverPlaceholder({ className = '', label = 'BOOK COVER' }) {
  return (
    <div
      className={`book-cover-blank ${className}`}
      role="img"
      aria-label="Cover artwork not added yet"
    >
      <span className="book-cover-blank__icon" aria-hidden="true">✦</span>
      <span className="book-cover-blank__label">{label}</span>
      <span className="book-cover-blank__shimmer" aria-hidden="true" />
    </div>
  )
}
