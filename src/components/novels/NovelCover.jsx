import { useState } from 'react'
import BookCoverPlaceholder from '../shared/BookCoverPlaceholder'
import './NovelCover.css'

export default function NovelCover({
  novel,
  className = '',
  loading = 'lazy',
  decorative = false,
}) {
  const coverImage = novel.coverImage || null
  const [failedSource, setFailedSource] = useState(null)
  const showImage = Boolean(coverImage) && failedSource !== coverImage

  return (
    <div className={`novel-cover ${className}`}>
      {showImage ? (
        <img
          src={coverImage}
          alt={decorative ? '' : `${novel.title} book cover`}
          className="novel-cover__image"
          loading={loading}
          onError={() => setFailedSource(coverImage)}
        />
      ) : (
        <BookCoverPlaceholder className="novel-cover__blank" />
      )}
      <div className="novel-cover__spine" aria-hidden="true" />
      <div className="novel-cover__pages" aria-hidden="true" />
      <div className="novel-cover__gloss" aria-hidden="true" />
    </div>
  )
}
