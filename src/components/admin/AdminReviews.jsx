import { useCallback, useEffect, useState } from 'react'

import {
  deleteReview,
  deleteReviewReply,
  listReviews,
  setReviewPublished,
  setReviewReplyPublished,
} from '../../lib/adminApi'

const PAGE_SIZE = 20

const TYPE_LABELS = { poem: 'Poem', story: 'Story', novel: 'Novel', article: 'Article' }

const TYPE_FILTERS = [
  { id: '', label: 'All types' },
  { id: 'poem', label: 'Poems' },
  { id: 'story', label: 'Stories' },
  { id: 'novel', label: 'Novels' },
  { id: 'article', label: 'Articles' },
]

function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Admin review moderation.
 *
 * Shows the pending reader reviews (and their replies) so the author can
 * approve, hide or delete them. Only approved reviews are shown to readers.
 */
export default function AdminReviews() {
  const [typeFilter, setTypeFilter] = useState('')

  const [reviews, setReviews] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState(null)
  /* Pending deletion awaiting confirmation: { kind: 'review' | 'reply', id, publication, preview }. */
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const data = await listReviews({
        status: 'pending',
        type: typeFilter || undefined,
        limit: PAGE_SIZE,
      })
      setReviews(data?.reviews ?? [])
      setNextCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
      setStatus('ready')
    } catch (err) {
      setError(err?.message ?? 'Could not load reviews.')
      setStatus('error')
    }
  }, [typeFilter])

  /* Defer the loader so its state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])

  /* Let the confirmation dialog be dismissed with Escape. */
  useEffect(() => {
    if (!confirm) return undefined
    function onKey(event) { if (event.key === 'Escape') setConfirm(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm])

  async function loadMore() {
    if (loadingMore || !hasMore || !nextCursor) return
    setLoadingMore(true)
    try {
      const data = await listReviews({
        status: 'pending',
        type: typeFilter || undefined,
        limit: PAGE_SIZE,
        cursor: nextCursor,
      })
      setReviews((prev) => [...prev, ...(data?.reviews ?? [])])
      setNextCursor(data?.nextCursor ?? null)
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

  /* Deleting is permanent, so it goes through a designed confirmation dialog
     instead of the browser's native window.confirm. */
  function requestRemoveReview(review) {
    setConfirm({
      kind: 'review',
      id: review.id,
      publication: review.publicationTitle ?? 'this publication',
      preview: review.quote
        || (review.rating != null ? `${Number(review.rating).toFixed(1)} / 5 rating` : ''),
    })
  }

  function requestRemoveReply(reply, review) {
    setConfirm({
      kind: 'reply',
      id: reply.id,
      publication: review?.publicationTitle ?? 'this publication',
      preview: reply.replyText ?? '',
    })
  }

  async function confirmRemove() {
    if (!confirm) return
    const { kind, id } = confirm
    try {
      if (kind === 'review') {
        await runAction(id, () => deleteReview(id), 'Review deleted.')
      } else {
        await runAction(id, () => deleteReviewReply(id), 'Reply deleted.')
      }
    } finally {
      setConfirm(null)
    }
  }

  function toggleReply(reply) {
    const next = !reply.isPublished
    runAction(
      reply.id,
      () => setReviewReplyPublished(reply.id, next),
      next ? 'Reply approved.' : 'Reply hidden.'
    )
  }

  return (
    <div className="admin-rev">
      <div className="admin-rev__toolbar">
        <h2 className="admin-panel__title">Pending reviews</h2>

        <select
          className="admin-rev__select"
          value={typeFilter}
          aria-label="Filter by publication type"
          onChange={(event) => setTypeFilter(event.target.value)}
        >
          {TYPE_FILTERS.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </div>

      {notice && <div className="admin-status" role="status">{notice}</div>}
      {error && <div className="admin-status admin-status--error" role="alert">{error}</div>}

      {status === 'loading' && <div className="admin-status"><span className="admin-spinner" />Loading reviews…</div>}

      {status === 'ready' && reviews.length === 0 && (
        <div className="admin-panel admin-empty">
          No pending reviews to show.
        </div>
      )}

      {status === 'ready' && reviews.length > 0 && (
        <ul className="admin-rev__list">
          {reviews.map((review) => (
            <li key={review.id} className="admin-rev__card">
              <div className="admin-rev__head">
                <div className="admin-rev__who">
                  <span className="admin-rev__name">{review.reviewerName}</span>
                  <span className="admin-rev__rating">
                    {review.rating != null ? `${Number(review.rating).toFixed(1)} / 5` : 'No rating'}
                  </span>
                  <span className="admin-rev__date">{formatDate(review.createdAt)}</span>
                </div>
                <span className={`admin-badge admin-badge--${review.isPublished ? 'published' : 'draft'}`}>
                  {review.isPublished ? 'Published' : 'Pending'}
                </span>
              </div>

              <p className="admin-rev__pub">
                On <strong>{review.publicationTitle}</strong>
                <span className="admin-rev__pub-type"> · {TYPE_LABELS[review.publicationType] ?? review.publicationType}</span>
              </p>

              {review.quote && <p className="admin-rev__quote">{review.quote}</p>}
              {review.source && <p className="admin-rev__source">Source: {review.source}</p>}

              <div className="admin-rev__actions">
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
                        <span className="admin-rev__name">{reply.reviewerName}</span>
                        <span className="admin-rev__date">{formatDate(reply.createdAt)}</span>
                        <span className={`admin-badge admin-badge--${reply.isPublished ? 'published' : 'draft'}`}>
                          {reply.isPublished ? 'Published' : 'Pending'}
                        </span>
                      </div>
                      <p className="admin-rev__reply-text">{reply.replyText}</p>
                      <div className="admin-rev__actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--ghost"
                          disabled={busyId === reply.id}
                          onClick={() => toggleReply(reply)}
                        >
                          {reply.isPublished ? 'Hide' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger"
                          disabled={busyId === reply.id}
                          onClick={() => requestRemoveReply(reply, review)}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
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
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}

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
            aria-labelledby="admin-rev-del-title"
            aria-describedby="admin-rev-del-text"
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

            <h3 className="admin-modal__title" id="admin-rev-del-title">
              {confirm.kind === 'review' ? 'Delete this review?' : 'Delete this reply?'}
            </h3>
            <p className="admin-modal__text" id="admin-rev-del-text">
              {confirm.kind === 'review' ? (
                <>The review on <strong>{confirm.publication}</strong> and all of its replies will be
                permanently removed. This action cannot be undone.</>
              ) : (
                <>This reply on <strong>{confirm.publication}</strong> will be permanently removed.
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
