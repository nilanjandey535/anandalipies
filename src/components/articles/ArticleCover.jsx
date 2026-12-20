import { useState } from 'react'
import BookCoverPlaceholder from '../shared/BookCoverPlaceholder'
import './ArticleCover.css'

export default function ArticleCover({
  article,
  className = '',
  loading = 'lazy',
  decorative = false,
}) {
  const coverImage = article.coverImage || null
  const [failedSource, setFailedSource] = useState(null)
  const showImage = Boolean(coverImage) && failedSource !== coverImage

  return (
    <div className={`article-cover ${className}`}>
      {showImage ? (
        <img
          src={coverImage}
          alt={decorative ? '' : `${article.title} article cover`}
          className="article-cover__image"
          loading={loading}
          onError={() => setFailedSource(coverImage)}
        />
      ) : (
        <BookCoverPlaceholder className="article-cover__blank" />
      )}
      <div className="article-cover__spine" aria-hidden="true" />
      <div className="article-cover__pages" aria-hidden="true" />
      <div className="article-cover__gloss" aria-hidden="true" />
    </div>
  )
}
