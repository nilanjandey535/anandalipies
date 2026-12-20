import { useState } from 'react'
import BookCoverPlaceholder from '../shared/BookCoverPlaceholder'
import './StoryCover.css'

export default function StoryCover({
  story,
  className = '',
  loading = 'lazy',
  decorative = false,
}) {
  const coverImage = story.coverImage || null
  const [failedSource, setFailedSource] = useState(null)
  const showImage = Boolean(coverImage) && failedSource !== coverImage

  return (
    <div className={`story-cover ${className}`}>
      {showImage ? (
        <img
          src={coverImage}
          alt={decorative ? '' : `${story.title} book cover`}
          className="story-cover__image"
          loading={loading}
          onError={() => setFailedSource(coverImage)}
        />
      ) : (
        <BookCoverPlaceholder className="story-cover__blank" />
      )}
      <div className="story-cover__spine" aria-hidden="true" />
      <div className="story-cover__pages" aria-hidden="true" />
      <div className="story-cover__gloss" aria-hidden="true" />
    </div>
  )
}
