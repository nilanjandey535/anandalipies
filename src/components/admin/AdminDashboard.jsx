import { useEffect, useState } from 'react'

import { fetchOverview } from '../../lib/adminApi'

const STAT_CARDS = [
  { key: 'total',     label: 'Total works',   hint: 'All publications' },
  { key: 'published', label: 'Published',     hint: 'Live on the site' },
  { key: 'drafts',    label: 'Drafts',        hint: 'Not yet published' },
  { key: 'media',     label: 'Media assets',  hint: 'Uploaded files' },
]

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
    })
  } catch {
    return '—'
  }
}

/**
 * Dashboard overview — high-level counts plus the most recent publications.
 * Fetching here (rather than in the layout) keeps the overview self-contained;
 * a 401 means the session expired, so we surface it as an error message.
 */
export default function AdminDashboard({ onNavigate }) {
  const [state, setState] = useState({ data: null, loading: true, error: null })

  useEffect(() => {
    let cancelled = false

    fetchOverview()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null })
      })
      .catch((err) => {
        if (!cancelled) setState({ data: null, loading: false, error: err?.message ?? 'Failed to load.' })
      })

    return () => { cancelled = true }
  }, [])

  if (state.loading) {
    return (
      <div className="admin-panel admin-status" role="status">
        <span className="admin-spinner" aria-hidden="true" />
        Loading dashboard…
      </div>
    )
  }

  if (state.error) {
    return (
      <div className="admin-panel admin-status admin-status--error" role="alert">
        {state.error}
      </div>
    )
  }

  const { stats, byType, recent } = state.data
  const pendingReviews = stats.pendingReviews ?? 0

  return (
    <div className="admin-dashboard">
      {pendingReviews > 0 && (
        <button
          type="button"
          className="admin-notice"
          onClick={() => onNavigate?.('reviews')}
        >
          <span className="admin-notice__count" aria-hidden="true">{pendingReviews}</span>
          <span className="admin-notice__text">
            {pendingReviews === 1
              ? 'review needs your verification'
              : 'reviews need your verification'}
          </span>
          <span className="admin-notice__cta">Review now →</span>
        </button>
      )}

      <div className="admin-stats">
        {STAT_CARDS.map((card) => (
          <div className="admin-stat" key={card.key}>
            <span className="admin-stat__value">{stats[card.key]}</span>
            <span className="admin-stat__label">{card.label}</span>
            <span className="admin-stat__hint">{card.hint}</span>
          </div>
        ))}
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <h2 className="admin-panel__title">By collection</h2>
          <ul className="admin-bars">
            {byType.map((row) => (
              <li className="admin-bar" key={row.type}>
                <span className="admin-bar__label">{row.label}</span>
                <span className="admin-bar__value">{row.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="admin-panel">
          <h2 className="admin-panel__title">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="admin-empty">No publications yet.</p>
          ) : (
            <ul className="admin-activity">
              {recent.map((item) => (
                <li className="admin-activity__item" key={item.id}>
                  <div className="admin-activity__main">
                    <span className="admin-activity__title">{item.title}</span>
                    <span className="admin-activity__meta">
                      {item.typeLabel} · {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <span className={`admin-badge admin-badge--${item.status}`}>
                    {item.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
