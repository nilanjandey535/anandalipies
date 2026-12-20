import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import Header from '../components/Header'
import Footer from '../components/Footer'
import Link from '../components/Link'
import ReviewsSection from '../components/ReviewsSection'
import PublicationToc from '../components/publication/PublicationToc'
import PublicationReader from '../components/publication/PublicationReader'
import { resolvePage, useRoute } from '../lib/router'
import { SITE_URL, useSeo } from '../hooks/useSeo'
import './PublicationPage.css'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/* Story reading-time buckets (stored values) → human-readable labels. */
const READING_TIME_LABELS = {
  within_5_min: 'Within 5 min',
  '5_to_10_min': '5-10 min',
  '10_to_15_min': '10-15 min',
  over_15_min: 'Over 15 min',
}

/* Publication type → schema.org type for the page's structured data. */
const SCHEMA_TYPES = { poem: 'Poem', story: 'ShortStory', novel: 'Book', article: 'Article' }

/** Thrown on a 404 so the page can show "not found" without retrying. */
class PublicationNotFoundError extends Error {}

/** GET one publication by slug; resolves to the publication, or null if absent. */
async function fetchPublication(slug) {
  const res = await fetch(`${API_BASE}/api/publications/${encodeURIComponent(slug)}`, {
    headers: { Accept: 'application/json' },
  })
  if (res.status === 404) throw new PublicationNotFoundError('Publication not found')
  if (!res.ok) throw new Error(`API error: ${res.status}`)

  const data = await res.json()
  return data?.publication ?? null
}

/**
 * Return the reader to the page they opened this publication from. The anchor’s
 * `#home` href is the fallback for when the page was opened directly (nothing to
 * go back to); otherwise the browser’s own history restores the origin page and
 * its scroll position.
 */
function handleBack(event) {
  if (window.history.length > 1) {
    event.preventDefault()
    window.history.back()
  }
}

function BookIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  )
}

function DetailSkeleton() {
  return (
    <div className="pub-detail__skeleton" aria-hidden="true">
      <div className="pub-detail__skeleton-cover" />
      <div className="pub-detail__skeleton-lines">
        <div className="pub-detail__skeleton-line pub-detail__skeleton-line--short" />
        <div className="pub-detail__skeleton-line pub-detail__skeleton-line--title" />
        <div className="pub-detail__skeleton-line" />
        <div className="pub-detail__skeleton-line" />
        <div className="pub-detail__skeleton-line pub-detail__skeleton-line--medium" />
      </div>
    </div>
  )
}

function DetailMessage({ title, message }) {
  return (
    <div className="pub-detail__message" role="status">
      <div className="pub-detail__message-icon" aria-hidden="true">📖</div>
      <h1 className="pub-detail__message-title">{title}</h1>
      {message && <p className="pub-detail__message-text">{message}</p>}
      <Link to="/" className="pub-detail__back-link" onClick={handleBack}>← Back</Link>
    </div>
  )
}

/** About tab — the full synopsis beneath the tabs. */
function AboutPanel({ publication }) {
  const text = publication.description || publication.excerpt || ''

  return (
    <div className="pub-detail__description">
      <h2 className="pub-detail__about-heading">Synopsis</h2>
      {text ? (
        text.split('\n').filter((line) => line.trim() !== '').map((line, index) => (
          <p key={index}>{line}</p>
        ))
      ) : (
        <p className="pub-detail__about-empty">No description has been added for this publication yet.</p>
      )}
    </div>
  )
}

/**
 * Single publication detail page.
 * Reached from a Featured Publication card via /publication/<slug>.
 *
 * Below the hero the page is split into tabs — About, Table of Contents (only
 * when the work has chapters) and Reviews. "Start reading" opens the in-page
 * reader at the first chapter; a Table of Contents entry opens it at that one.
 */
export default function PublicationPage() {
  // The slug comes straight from the URL (/publication/<slug>), so navigating
  // to another publication re-renders with the new slug automatically.
  const { path } = useRoute()
  const { slug } = resolvePage(path)

  const [activeTab, setActiveTab] = useState('about')
  const [reader, setReader] = useState(null) // { startNumber } while open

  // Reset the visible tab and close the reader whenever the publication changes.
  const [prevSlug, setPrevSlug] = useState(slug)
  if (prevSlug !== slug) {
    setPrevSlug(slug)
    setActiveTab('about')
    setReader(null)
  }

  const canLoad = Boolean(slug && API_BASE)

  /* Cached per slug by TanStack Query (see src/lib/queryClient.js), so opening a
     publication again reuses the response instead of fetching it twice. */
  const query = useQuery({
    queryKey: ['publication', slug],
    queryFn: () => fetchPublication(slug),
    enabled: canLoad,
    // A missing publication is final — retrying it is pointless.
    retry: (failureCount, error) =>
      !(error instanceof PublicationNotFoundError) && failureCount < 1,
  })

  const publication = query.data ?? null

  let status // loading | ready | not-found | error
  if (!slug) status = 'not-found'
  else if (!API_BASE) status = 'error'
  else if (query.isPending) status = 'loading'
  else if (query.isError) {
    status = query.error instanceof PublicationNotFoundError ? 'not-found' : 'error'
  } else status = publication ? 'ready' : 'not-found'

  // Page-level SEO: title/description/structured data come from the loaded work,
  // and unfinished pages (loading / missing) stay out of the index.
  useSeo({
    title: publication ? `${publication.title} | Ananda Lipies` : 'Publication | Ananda Lipies',
    description:
      publication?.excerpt ||
      publication?.description ||
      'Read this work by Ananda Manna on Ananda Lipies — Bengali poems, stories, novels and articles.',
    keywords: [
      publication?.title,
      publication?.genre,
      publication?.language,
      'Ananda Manna',
      'Ananda Lipies',
      'Bengali literature',
      'বাংলা সাহিত্য',
    ]
      .filter(Boolean)
      .join(', '),
    path: `/publication/${slug ?? ''}`,
    type: publication?.type === 'article' ? 'article' : 'book',
    robots: status === 'ready' ? undefined : 'noindex, follow',
    jsonLd: publication && {
      '@context': 'https://schema.org',
      '@type': SCHEMA_TYPES[publication.type] ?? 'CreativeWork',
      name: publication.title,
      headline: publication.title,
      description: publication.excerpt || publication.description || undefined,
      image: publication.coverImage || undefined,
      url: `${SITE_URL}/publication/${publication.slug}`,
      inLanguage: 'bn',
      genre: publication.genre || undefined,
      datePublished: publication.publishedAt ?? publication.date ?? undefined,
      author: { '@type': 'Person', name: 'Ananda Manna', url: `${SITE_URL}/about` },
      publisher: { '@type': 'Organization', name: 'Ananda Lipies' },
    },
  })

  const sectionCount = publication?.sectionCount ?? 0

  /* Tabs are built from the data: a work with no chapters has no Table of
     Contents to show. "About" first, "Reviews" last. */
  const tabs = publication
    ? [
        { id: 'about', label: 'About' },
        ...(sectionCount > 0 ? [{ id: 'toc', label: 'Table of Contents' }] : []),
        { id: 'reviews', label: 'Reviews' },
      ]
    : []

  // English date (not Bengali), then reading time, chapter count and facts.
  const meta = publication
    ? [
        publication.dateEn || publication.dateBn,
        publication.readingTimeMinutes
          ? `${READING_TIME_LABELS[publication.readingTimeMinutes] ?? publication.readingTimeMinutes} read`
          : null,
        sectionCount > 0 ? `${sectionCount} ${sectionCount === 1 ? 'chapter' : 'chapters'}` : null,
        publication.genre,
        publication.language,
        publication.publicationYear,
      ].filter(Boolean)
    : []

  const openReader = (startNumber = null) => setReader({ startNumber })

  return (
    <>
      <Header />

      <main id="main-content" className="pub-detail">
        <div className="container">
          <Link to="/" className="pub-detail__crumb" onClick={handleBack}>← Back</Link>

          {status === 'loading' && <DetailSkeleton />}

          {status === 'not-found' && (
            <DetailMessage
              title="Publication not found"
              message="This publication may have been moved or is no longer published."
            />
          )}

          {status === 'error' && (
            <DetailMessage
              title="Couldn’t load this publication"
              message="The server is unreachable right now. Please try again later."
            />
          )}

          {status === 'ready' && publication && (
            <>
              <article className="pub-detail__article">
                <div className="pub-detail__cover-wrap">
                  {publication.coverImage ? (
                    <img
                      src={publication.coverImage}
                      alt={`${publication.title} — cover`}
                      className="pub-detail__cover"
                    />
                  ) : (
                    <div className="pub-detail__cover pub-detail__cover--placeholder" aria-hidden="true">📖</div>
                  )}
                </div>

                <div className="pub-detail__body">
                  <span className="pub-detail__category">
                    {publication.categoryBn || publication.category}
                  </span>

                  <h1 className="pub-detail__title">{publication.title}</h1>

                  {meta.length > 0 && (
                    <ul className="pub-detail__meta">
                      {meta.map((item, index) => (
                        <li key={index} className="pub-detail__meta-item">{item}</li>
                      ))}
                    </ul>
                  )}

                  {publication.excerpt && (
                    <p className="pub-detail__lead">{publication.excerpt}</p>
                  )}

                  <div className="pub-detail__actions">
                    <button className="btn-primary" type="button" onClick={() => openReader(null)}>
                      <BookIcon />
                      Start Reading
                    </button>
                    {sectionCount > 0 && (
                      <button
                        className="btn-outline"
                        type="button"
                        onClick={() => setActiveTab('toc')}
                      >
                        View Chapters
                      </button>
                    )}
                  </div>
                </div>
              </article>

              <section className="pub-tabs">
                <div className="pub-tabs__bar" role="tablist" aria-label="Publication sections">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`pub-tab-${tab.id}`}
                      aria-controls={`pub-panel-${tab.id}`}
                      aria-selected={activeTab === tab.id}
                      className={`pub-tabs__tab${activeTab === tab.id ? ' is-active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div
                  className="pub-tabs__panel"
                  role="tabpanel"
                  id={`pub-panel-${activeTab}`}
                  aria-labelledby={`pub-tab-${activeTab}`}
                >
                  {activeTab === 'about' && <AboutPanel publication={publication} />}

                  {activeTab === 'toc' && (
                    <PublicationToc
                      slug={publication.slug}
                      type={publication.type}
                      total={sectionCount}
                      title={publication.title}
                      publishedAt={publication.publishedAt ?? publication.date}
                      onOpenChapter={(number) => openReader(number)}
                    />
                  )}

                  {activeTab === 'reviews' && <ReviewsSection publication={publication} />}
                </div>
              </section>

              {reader && (
                <PublicationReader
                  slug={publication.slug}
                  title={publication.title}
                  startNumber={reader.startNumber}
                  onClose={() => setReader(null)}
                />
              )}
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  )
}
