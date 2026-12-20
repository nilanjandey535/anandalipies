import { useCallback, useEffect, useRef, useState } from 'react'

import {
  createAuthorReply,
  deleteReview,
  deleteReviewReply,
  listReviews,
  setReviewPublished,
  setReviewReplyPublished,
} from '../../lib/adminApi'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'

const PAGE_SIZE = 20

const TYPE_LABELS = { poem: 'Poem', story: 'Story', novel: 'Novel', article: 'Article' }

function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Read-only star row (supports half stars) — mirrors the reader look. */
function Stars({ value = 0 }) {
  const rounded = Math.round((Number(value) || 0) * 2) / 2
  return (
    <span className="admin-rev__stars" aria-label={`${rounded} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.max(0, Math.min(1, rounded - (star - 1)))
        return (
          <span key={star} className="admin-rev__star">
            <span className="admin-rev__star-glyph" aria-hidden="true">★</span>
            <span
              className="admin-rev__star-glyph admin-rev__star-glyph--fill"
              style={{ width: `${fill * 100}%` }}
              aria-hidden="true"
            >
              ★
            </span>
          </span>
        )
      })}
    </span>
  )
}

/**
 * Dedicated moderation page for a single publication.
 *
 * Shows every review belonging to that publication — across all states — with
 * its replies nested underneath, in the same shape as the reader interface.
 * The author can reply directly to any review or reply (signed "Author" in
 * blue, published immediately) and approve, hide or delete any review or reply.
 * “Exit” returns to the view the author came from (their state is preserved by
 * the caller).
 */
export default function AdminPublicationReviews({ publication, onExit }) {
  const publicationId = publication?.id

  /* Reviews list — each review carries its replies (all states). */
  const [reviews, setReviews] = useState([])
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [loadError, setLoadError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)

  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  /* Pending deletion awaiting confirmation: { kind: 'review' | 'reply', id, preview }. */
  const [confirm, setConfirm] = useState(null)
  /* Where the author was when the delete confirmation opened, to restore on close. */
  const confirmOriginRef = useRef(null)

  /* One reply composer at a time: { reviewId, replyToId, name }. */
  const [replyTarget, setReplyTarget] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const [replyError, setReplyError] = useState('')

  const load = useCallback(async () => {
    setStatus('loading')
    setLoadError('')
    try {
      const data = await listReviews({ status: 'all', publicationId, limit: PAGE_SIZE })
      setReviews(data?.reviews ?? [])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
      setStatus('ready')
    } catch (err) {
      setLoadError(err?.message ?? 'Could not load reviews.')
      setStatus('error')
    }
  }, [publicationId])

  /* Defer the loader so its state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])

  /* Let the confirmation dialog be dismissed with Escape. */
  useEffect(() => {
    if (!confirm) return undefined
    function onKey(event) { if (event.key === 'Escape') setConfirm(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm])

  /* Once the confirmation closes, focus returns to the button that opened it. */
  useEffect(() => {
    if (confirm) return
    const origin = confirmOriginRef.current
    if (!origin) return
    confirmOriginRef.current = null
    restoreOrigin(origin)
  }, [confirm])

  async function loadMore() {
    if (loadingMore || !hasMore || !cursor) return
    setLoadingMore(true)
    try {
      const data = await listReviews({ status: 'all', publicationId, limit: PAGE_SIZE, cursor })
      setReviews((prev) => [...prev, ...(data?.reviews ?? [])])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
    } catch (err) {
      setError(err?.message ?? 'Could not load more reviews.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function runAction(id, action, successMessage) {
    setBusyId(id)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(successMessage)
      await load()
    } catch (err) {
      setError(err?.message ?? 'The action failed.')
    } finally {
      setBusyId(null)
    }
  }

  function toggleReview(review) {
    const next = !review.isPublished
    runAction(
      review.id,
      () => setReviewPublished(review.id, next),
      next ? 'Review approved.' : 'Review hidden.'
    )
  }

  function toggleReply(reply) {
    const next = !reply.isPublished
    runAction(
      reply.id,
      () => setReviewReplyPublished(reply.id, next),
      next ? 'Reply approved.' : 'Reply hidden.'
    )
  }

  function requestRemoveReview(review) {
    confirmOriginRef.current = captureOrigin()
    setConfirm({
      kind: 'review',
      id: review.id,
      preview: review.quote
        || (review.rating != null ? `${Number(review.rating).toFixed(1)} / 5 rating` : ''),
    })
  }

  function requestRemoveReply(reply) {
    confirmOriginRef.current = captureOrigin()
    setConfirm({ kind: 'reply', id: reply.id, preview: reply.replyText ?? '' })
  }

  async function confirmRemove() {
    if (!confirm) return
    const { kind, id } = confirm
    try {
      if (kind === 'review') {
        /* Deleting a review cascades to its replies, so reload the list. */
        await runAction(id, () => deleteReview(id), 'Review deleted.')
      } else {
        await runAction(id, () => deleteReviewReply(id), 'Reply deleted.')
      }
    } finally {
      setConfirm(null)
    }
  }

  function openReply(reviewId, replyToId, name) {
    setReplyTarget({ reviewId, replyToId, name })
    setReplyText('')
    setReplyError('')
  }

  function cancelReply() {
    setReplyTarget(null)
    setReplyText('')
    setReplyError('')
  }

  async function submitReply(event) {
    event.preventDefault()
    if (!replyTarget) return
    const text = replyText.trim()
    if (!text) {
      setReplyError('Please write a reply.')
      return
    }
    setReplyBusy(true)
    setReplyError('')
    try {
      const data = await createAuthorReply(replyTarget.reviewId, text)
      const reply = data?.reply
      if (reply) {
        setReviews((prev) => prev.map((review) => (
          review.id === replyTarget.reviewId
            ? { ...review, replies: [...(review.replies ?? []), reply] }
            : review
        )))
      }
      setNotice('Reply posted as Author.')
      cancelReply()
    } catch (err) {
      setReplyError(err?.message ?? 'Could not post your reply.')
    } finally {
      setReplyBusy(false)
    }
  }

  /* The reply composer — rendered under a review (replyToId null) or a reply. */
  function renderReplyForm(reviewId, replyToId) {
    if (!replyTarget || replyTarget.reviewId !== reviewId || replyTarget.replyToId !== replyToId) {
      return null
    }
    return (
      <form className="admin-rev__reply-form" onSubmit={submitReply}>
        <textarea
          className="admin-textarea"
          rows={3}
          maxLength={2000}
          value={replyText}
          placeholder={replyTarget.name ? `Reply to ${replyTarget.name} as the author…` : 'Write a reply as the author…'}
          aria-label="Your reply"
          autoFocus
          onChange={(event) => setReplyText(event.target.value)}
        />
        {replyError && <p className="admin-rev__reply-error" role="alert">{replyError}</p>}
        <div className="admin-rev__reply-form-actions">
          <button className="admin-btn admin-btn--primary" type="submit" disabled={replyBusy}>
            {replyBusy ? 'Posting…' : 'Post reply'}
          </button>
          <button className="admin-btn admin-btn--ghost" type="button" onClick={cancelReply} disabled={replyBusy}>
            Cancel
          </button>
        </div>
      </form>
    )
  }

  const typeLabel = TYPE_LABELS[publication?.type] ?? publication?.type ?? 'publication'

  return (
    <div className="admin-rev">
      <div className="admin-pub-rev__head">
        <button
          type="button"
          className="admin-btn admin-btn--ghost admin-back-link"
          onClick={onExit}
        >
          ← Exit
        </button>
        <div className="admin-pub-rev__titles">
          <h2 className="admin-panel__title">{publication?.title}</h2>
          <p className="admin-pub-rev__sub">
            Reviews and replies for this {String(typeLabel).toLowerCase()} only.
          </p>
        </div>
      </div>

      {notice && <div className="admin-status" role="status">{notice}</div>}
      {error && <div className="admin-status admin-status--error" role="alert">{error}</div>}

      <section className="admin-panel">
        <h3 className="admin-panel__title">
          Reviews ({reviews.length}{hasMore ? '+' : ''})
        </h3>

        {status === 'loading' && (
          <div className="admin-status"><span className="admin-spinner" />Loading reviews…</div>
        )}
        {status === 'error' && (
          <div className="admin-status admin-status--error" role="alert">{loadError}</div>
        )}
        {status === 'ready' && reviews.length === 0 && (
          <p className="admin-empty">No reviews yet.</p>
        )}

        {status === 'ready' && reviews.length > 0 && (
          <ul className="admin-rev__list">
            {reviews.map((review) => (
              <li key={review.id} className="admin-rev__card">
                <div className="admin-rev__head">
                  <div className="admin-rev__who">
                    <span className={`admin-rev__name${review.isAuthor ? ' admin-rev__name--author' : ''}`}>
                      {review.reviewerName}
                    </span>
                    {review.rating != null && (
                      <span className="admin-rev__rating">
                        <Stars value={review.rating} />
                        <span className="admin-rev__rating-value">{Number(review.rating).toFixed(1)} / 5</span>
                      </span>
                    )}
                    {!review.isPublished && <span className="admin-rev__state">Pending</span>}
                  </div>
                  <span className="admin-rev__date">{formatDate(review.createdAt)}</span>
                </div>

                {review.quote && <p className="admin-rev__quote">{review.quote}</p>}
                {review.source && <p className="admin-rev__source">Source: {review.source}</p>}

                <div className="admin-rev__actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--ghost"
                    onClick={() => openReply(review.id, null, review.reviewerName)}
                  >
                    Reply
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--primary"
                    disabled={busyId === review.id}
                    onClick={() => toggleReview(review)}
                  >
                    {review.isPublished ? 'Hide' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--danger"
                    disabled={busyId === review.id}
                    onClick={() => requestRemoveReview(review)}
                  >
                    Delete
                  </button>
                </div>

                {review.replies?.length > 0 && (
                  <ul className="admin-rev__replies">
                    {review.replies.map((reply) => (
                      <li key={reply.id} className="admin-rev__reply">
                        <div className="admin-rev__reply-head">
                          <span className={`admin-rev__reply-name${reply.isAuthor ? ' admin-rev__name--author' : ''}`}>
                            {reply.reviewerName}
                          </span>
                          <span className="admin-rev__date">{formatDate(reply.createdAt)}</span>
                          {!reply.isPublished && <span className="admin-rev__state">Hidden</span>}
                        </div>
                        <p className="admin-rev__reply-text">{reply.replyText}</p>
                        <div className="admin-rev__actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--ghost admin-btn--sm"
                            onClick={() => openReply(review.id, reply.id, reply.reviewerName)}
                          >
                            Reply
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--ghost admin-btn--sm"
                            disabled={busyId === reply.id}
                            onClick={() => toggleReply(reply)}
                          >
                            {reply.isPublished ? 'Hide' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            disabled={busyId === reply.id}
                            onClick={() => requestRemoveReply(reply)}
                          >
                            Delete
                          </button>
                        </div>
                        {renderReplyForm(review.id, reply.id)}
                      </li>
                    ))}
                  </ul>
                )}

                {renderReplyForm(review.id, null)}
              </li>
            ))}
          </ul>
        )}

        {status === 'ready' && hasMore && (
          <button
            type="button"
            className="admin-btn admin-btn--ghost admin-rev__more"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading…' : 'Load more reviews'}
          </button>
        )}
      </section>

      {confirm && (
        <div
          className="admin-modal"
          role="presentation"
          onClick={() => { if (busyId !== confirm.id) setConfirm(null) }}
        >
          <div
            className="admin-modal__card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-pub-rev-del-title"
            aria-describedby="admin-pub-rev-del-text"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="admin-modal__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 7h16" />
                <path d="M10 11v6M14 11v6" />
                <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
                <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
              </svg>
            </span>

            <h3 className="admin-modal__title" id="admin-pub-rev-del-title">
              {confirm.kind === 'review' ? 'Delete this review?' : 'Delete this reply?'}
            </h3>
            <p className="admin-modal__text" id="admin-pub-rev-del-text">
              {confirm.kind === 'review' ? (
                <>The review on <strong>{publication?.title}</strong> and all of its replies will be
                permanently removed. This action cannot be undone.</>
              ) : (
                <>This reply on <strong>{publication?.title}</strong> will be permanently removed.
                This action cannot be undone.</>
              )}
            </p>

            {confirm.preview && <p className="admin-modal__quote">{confirm.preview}</p>}

            <div className="admin-modal__actions">
              <button
                className="admin-btn admin-btn--ghost"
                type="button"
                onClick={() => setConfirm(null)}
                disabled={busyId === confirm.id}
                autoFocus
              >
                Cancel
              </button>
              <button
                className="admin-btn admin-btn--danger-solid"
                type="button"
                onClick={confirmRemove}
                disabled={busyId === confirm.id}
              >
                {busyId === confirm.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
