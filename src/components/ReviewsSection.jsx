import { useCallback, useEffect, useState } from 'react'

import './ReviewsSection.css'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

const PAGE_SIZE = 10

/** A UUID for one submission — guards against accidental duplicate posts. */
function newSubmissionKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8
    return value.toString(16)
  })
}

function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/* ----------------------------- stars ----------------------------- */

function StarGlyphs({ fillFor }) {
  return [1, 2, 3, 4, 5].map((star) => (
    <span key={star} className="review-stars__star">
      <span className="review-stars__glyph review-stars__glyph--empty" aria-hidden="true">★</span>
      <span
        className="review-stars__glyph review-stars__glyph--fill"
        style={{ width: `${fillFor(star) * 100}%` }}
        aria-hidden="true"
      >
        ★
      </span>
    </span>
  ))
}

/** Read-only star row (supports half stars). */
function StarDisplay({ value = 0 }) {
  const rounded = Math.round((Number(value) || 0) * 2) / 2
  return (
    <span className="review-stars review-stars--display" aria-label={`${rounded} out of 5`}>
      <StarGlyphs fillFor={(star) => Math.max(0, Math.min(1, rounded - (star - 1)))} />
    </span>
  )
}

/** Clickable half-star picker. */
function StarRatingInput({ value, onChange }) {
  const [hover, setHover] = useState(0)
  const display = hover || value

  return (
    <div className="review-stars review-stars--input" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.max(0, Math.min(1, display - (star - 1)))
        return (
          <span key={star} className="review-stars__star" onMouseLeave={() => setHover(0)}>
            <span className="review-stars__glyph review-stars__glyph--empty" aria-hidden="true">★</span>
            <span
              className="review-stars__glyph review-stars__glyph--fill"
              style={{ width: `${fill * 100}%` }}
              aria-hidden="true"
            >
              ★
            </span>
            <button
              type="button"
              className="review-stars__half review-stars__half--left"
              aria-label={`Rate ${star - 0.5} out of 5`}
              onMouseEnter={() => setHover(star - 0.5)}
              onClick={() => onChange(star - 0.5)}
            />
            <button
              type="button"
              className="review-stars__half review-stars__half--right"
              aria-label={`Rate ${star} out of 5`}
              onMouseEnter={() => setHover(star)}
              onClick={() => onChange(star)}
            />
          </span>
        )
      })}
      <span className="review-stars__value">{value ? `${value.toFixed(1)} / 5` : 'Select a rating'}</span>
    </div>
  )
}

/* --------------------------- section --------------------------- */

/**
 * Reader reviews for a single publication.
 *
 * Reading is fully anonymous — no account, no personal details. New reviews are
 * submitted with a random display name and stay hidden until the author
 * approves them; the submitter sees their own review immediately, but only on
 * their own device and only until they leave this section. Replies, however,
 * appear immediately (the author can still hide or delete them). When the site
 * owner writes a review or reply it is signed "Author" in blue and published
 * right away.
 */
export default function ReviewsSection({ publication }) {
  const slug = publication?.slug

  const [reviews, setReviews] = useState([])
  const [summary, setSummary] = useState(null)
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false)

  // Review form
  const [rating, setRating] = useState(0)
  const [quote, setQuote] = useState('')
  const [submissionKey, setSubmissionKey] = useState(newSubmissionKey)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  // Reply form (one open at a time)
  const [replyTo, setReplyTo] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replyKey, setReplyKey] = useState(newSubmissionKey)
  const [replySubmitting, setReplySubmitting] = useState(false)
  const [replyError, setReplyError] = useState('')

  const loadFirstPage = useCallback(() => {
    if (!slug || !API_BASE) {
      setStatus('error')
      return undefined
    }
    let cancelled = false
    setStatus('loading')
    fetch(`${API_BASE}/api/reviews?slug=${encodeURIComponent(slug)}&limit=${PAGE_SIZE}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`API error: ${res.status}`)
        return res.json()
      })
      .then((data) => {
        if (cancelled) return
        setReviews(data.reviews ?? [])
        setSummary(data.summary ?? null)
        setNextCursor(data.nextCursor ?? null)
        setHasMore(Boolean(data.hasMore))
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [slug])

  /* Defer the loader so its state updates don't run synchronously in the effect,
     while still wiring up its cancellation on unmount / slug change. */
  useEffect(() => {
    let cleanup
    Promise.resolve().then(() => { cleanup = loadFirstPage() })
    return () => { if (cleanup) cleanup() }
  }, [loadFirstPage])

  async function loadMore() {
    if (loadingMore || !hasMore || !nextCursor) return
    setLoadingMore(true)
    try {
      const res = await fetch(
        `${API_BASE}/api/reviews?slug=${encodeURIComponent(slug)}&limit=${PAGE_SIZE}&cursor=${encodeURIComponent(nextCursor)}`,
        { headers: { Accept: 'application/json' } }
      )
      if (!res.ok) throw new Error(`API error: ${res.status}`)
      const data = await res.json()
      setReviews((prev) => [...prev, ...(data.reviews ?? [])])
      setNextCursor(data.nextCursor ?? null)
      setHasMore(Boolean(data.hasMore))
    } catch {
      // Keep what is already shown; the visitor can try again.
    } finally {
      setLoadingMore(false)
    }
  }

  async function submitReview(event) {
    event.preventDefault()
    setFormError('')

    const trimmedQuote = quote.trim()
    // A rating, a written review, or both — never neither.
    if (!rating && trimmedQuote.length === 0) {
      setFormError('Please add a rating or write a few words.')
      return
    }
    if (trimmedQuote.length > 0 && trimmedQuote.length < 3) {
      setFormError('Please write at least a few words.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_BASE}/api/reviews`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          publicationSlug: slug,
          rating: rating || undefined,
          quote: trimmedQuote || undefined,
          submissionKey,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error?.message ?? 'Could not submit your review right now.')
      }
      const review = data?.review
      // Show the submitted review right away. A pending one lives only in this
      // component's state, so it disappears as soon as the visitor leaves the
      // review section and is never shown again until the author approves it.
      if (review) {
        setReviews((prev) => [{ ...review, replies: review.replies ?? [] }, ...prev])
      }
      setRating(0)
      setQuote('')
      setSubmissionKey(newSubmissionKey())
    } catch (err) {
      setFormError(err.message || 'Could not submit your review right now.')
    } finally {
      setSubmitting(false)
    }
  }

  function openReply(reviewId) {
    setReplyTo(reviewId)
    setReplyText('')
    setReplyKey(newSubmissionKey())
    setReplyError('')
  }

  async function submitReply(event) {
    event.preventDefault()
    setReplyError('')

    if (replyText.trim().length < 1) {
      setReplyError('Please write a reply.')
      return
    }

    setReplySubmitting(true)
    try {
      const res = await fetch(`${API_BASE}/api/reviews/${replyTo}/replies`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ replyText: replyText.trim(), submissionKey: replyKey }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error?.message ?? 'Could not submit your reply right now.')
      }
      const reply = data?.reply
      // Replies appear immediately, so add the new one to the list right away.
      if (reply) {
        setReviews((prev) =>
          prev.map((review) =>
            review.id === replyTo
              ? { ...review, replies: [...(review.replies ?? []), reply] }
              : review
          )
        )
      }
      setReplyTo(null)
      setReplyText('')
      setReplyKey(newSubmissionKey())
    } catch (err) {
      setReplyError(err.message || 'Could not submit your reply right now.')
    } finally {
      setReplySubmitting(false)
    }
  }

  const average = summary?.average ?? null
  const total = summary?.total ?? 0

  return (
    <section className="reviews" aria-labelledby="reviews-heading">
      <div className="reviews__head">
        <h2 className="reviews__heading" id="reviews-heading">Reader Reviews</h2>
        {total > 0 && (
          <div className="reviews__summary">
            <StarDisplay value={average ?? 0} />
            <span className="reviews__summary-text">
              {average != null ? average.toFixed(1) : '—'} / 5 · {total} {total === 1 ? 'review' : 'reviews'}
            </span>
          </div>
        )}
      </div>

      {/* ---------------- Submit a review ---------------- */}
      <form className="reviews__form" onSubmit={submitReview}>
        <h3 className="reviews__form-title">Share your thoughts</h3>
        <p className="reviews__form-hint">Add a rating, a written review — or both.</p>

        <div className="reviews__row">
          <div className="reviews__field">
            <span className="reviews__label">Your rating</span>
            <StarRatingInput value={rating} onChange={setRating} />
          </div>

          <div className="reviews__field">
            <label className="reviews__label" htmlFor="review-quote">Your review</label>
            <textarea
              id="review-quote"
              className="reviews__textarea"
              rows={3}
              maxLength={4000}
              value={quote}
              placeholder="What did you think of this publication?"
              onChange={(event) => setQuote(event.target.value)}
            />
          </div>
        </div>

        {formError && <p className="reviews__error" role="alert">{formError}</p>}

        <button className="reviews__submit" type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit review'}
        </button>
      </form>

      {/* ---------------- Approved reviews ---------------- */}
      {status === 'loading' && <p className="reviews__status" role="status">Loading reviews…</p>}

      {status === 'error' && (
        <p className="reviews__status reviews__status--error" role="status">
          Reviews are unavailable right now.
        </p>
      )}

      {status === 'ready' && reviews.length === 0 && (
        <p className="reviews__status">No reviews yet — be the first to share your thoughts.</p>
      )}

      {status === 'ready' && reviews.length > 0 && (
        <ul className="reviews__list">
          {reviews.map((review) => (
            <li key={review.id} className="review">
              <div className="review__head">
                <span className={`review__name${review.isAuthor ? ' review__name--author' : ''}`}>
                  {review.reviewerName}
                </span>
                {review.rating != null && (
                  <span className="review__rating">
                    <StarDisplay value={review.rating} />
                    <span className="review__rating-value">{Number(review.rating).toFixed(1)} / 5</span>
                  </span>
                )}
              </div>

              {review.quote && <p className="review__quote">{review.quote}</p>}

              {review.source && <p className="review__source">Source: {review.source}</p>}
              <p className="review__date">{formatDate(review.createdAt)}</p>

              {review.replies?.length > 0 && (
                <ul className="replies">
                  {review.replies.map((reply) => (
                    <li key={reply.id} className="reply">
                      <div className="reply__head">
                        <span className={`reply__name${reply.isAuthor ? ' reply__name--author' : ''}`}>
                          {reply.reviewerName}
                        </span>
                        <span className="reply__date">{formatDate(reply.createdAt)}</span>
                      </div>
                      <p className="reply__text">{reply.replyText}</p>
                    </li>
                  ))}
                </ul>
              )}

              {replyTo === review.id ? (
                <form className="reply-form" onSubmit={submitReply}>
                  <textarea
                    className="reviews__textarea"
                    rows={3}
                    maxLength={2000}
                    value={replyText}
                    placeholder="Write a reply…"
                    aria-label="Your reply"
                    autoFocus
                    onChange={(event) => setReplyText(event.target.value)}
                  />
                  {replyError && <p className="reviews__error" role="alert">{replyError}</p>}
                  <div className="reply-form__actions">
                    <button className="reviews__submit" type="submit" disabled={replySubmitting}>
                      {replySubmitting ? 'Submitting…' : 'Submit reply'}
                    </button>
                    <button
                      className="reviews__cancel"
                      type="button"
                      onClick={() => { setReplyTo(null); setReplyError('') }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button className="review__reply-btn" type="button" onClick={() => openReply(review.id)}>
                  Reply
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {status === 'ready' && hasMore && (
        <button className="reviews__more" type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Loading…' : 'Show more reviews'}
        </button>
      )}
    </section>
  )
}
