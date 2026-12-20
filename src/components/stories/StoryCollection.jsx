import { useState, useMemo, useCallback } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import {
  STORIES_PER_PAGE,
} from './storiesData'
import StoryCover from './StoryCover'
import './StoryCollection.css'

/* =========================================================
   ICONS
   ========================================================= */
function ChevronLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

/* =========================================================
   READING-LENGTH GROUPS
   ---------------------------------------------------------
   Matched against the stored `reading_time_minutes` value from
   the publications table (not an estimate computed on the client):
     quick  : within_5_min   (under 5 min)
     short  : 5_to_10_min    (5 – 10 min)
     medium : 10_to_15_min   (10 – 15 min)
     long   : over_15_min    (over 15 min)
   ========================================================= */
const LENGTH_GROUPS = [
  { id: 'all', label: 'All lengths', value: null },
  { id: 'quick', label: 'Quick Read (under 5 min)', value: 'within_5_min' },
  { id: 'short', label: 'Short Read (5–10 min)', value: '5_to_10_min' },
  { id: 'medium', label: 'Medium Read (10–15 min)', value: '10_to_15_min' },
  { id: 'long', label: 'Long Read (over 15 min)', value: 'over_15_min' },
]

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest First' },
  { id: 'oldest', label: 'Oldest First' },
  { id: 'az', label: 'Alphabetical (A–Z)' },
]

/* Sort key for date ordering. Uses the ISO `date` the API always provides
   (it falls back to created_at) instead of the localized display string,
   which is null/unparseable when `published_at` is missing. */
function publishedTime(item) {
  const value = item.date ?? item.publishedAt
  const time = value ? new Date(value).getTime() : 0
  return Number.isNaN(time) ? 0 : time
}

/* =========================================================
   STORY CARD
   ========================================================= */
function StoryCard({ story, onOpen, index, reduced }) {
  const variants = {
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1], delay: Math.min(index * 0.06, 0.4) },
    },
  }

  return (
    <motion.article
      className="story-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      layout
    >
      <button
        type="button"
        className="story-card__cover-button"
        onClick={() => onOpen(story)}
        aria-label={`Explore story: ${story.title}`}
      >
        <div className="story-card__cover-wrap">
          <StoryCover story={story} />
          <span className="story-card__cover-overlay"><span>EXPLORE STORY</span></span>
        </div>
        {story.featured && <span className="story-card__featured-flag">Author’s Pick</span>}
      </button>

      <div className="story-card__info">
        <span className="story-card__genre">{story.genre}</span>
        <h3 className="story-card__title">{story.title}</h3>
        {story.titleBn && <p className="story-card__title-bn" lang="bn">{story.titleBn}</p>}
        <p className="story-card__author">By {story.author || 'Ananda Manna'}</p>
      </div>
    </motion.article>
  )
}

/* =========================================================
   PAGINATION
   ========================================================= */
function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null

  const pages = []
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…')
    }
  }

  return (
    <nav className="pagination" aria-label="Story archive pagination">
      <button
        className="pagination__btn pagination__btn--prev"
        onClick={() => onPage(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>

      <div className="pagination__pages">
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`ellipsis-${i}`} className="pagination__ellipsis" aria-hidden="true">…</span>
          ) : (
            <button
              key={p}
              className={`pagination__page${page === p ? ' active' : ''}`}
              onClick={() => onPage(p)}
              aria-label={`Page ${p}`}
              aria-current={page === p ? 'page' : undefined}
            >
              {p}
            </button>
          )
        )}
      </div>

      <button
        className="pagination__btn pagination__btn--next"
        onClick={() => onPage(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </nav>
  )
}

/* =========================================================
   FILTER TOOLBAR
   ========================================================= */
function FilterToolbar({ genres, genre, onGenre, languages, language, onLanguage, length, onLength, sort, onSort }) {
  return (
    <div className="story-toolbar" role="group" aria-label="Filter and sort stories">
      <h3 className="story-toolbar__heading">Find Your Next Story</h3>

      <div className="story-toolbar__controls">
        {/* Genre */}
        <div className="story-toolbar__field">
          <label className="story-toolbar__label" htmlFor="story-genre">Story genre</label>
          <select
            id="story-genre"
            className="story-toolbar__select"
            value={genre}
            onChange={e => onGenre(e.target.value)}
            aria-label="Filter by genre"
          >
            <option value="all">All</option>
            {genres.map(g => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        {/* Language */}
        <div className="story-toolbar__field">
          <label className="story-toolbar__label" htmlFor="story-language">Language</label>
          <select
            id="story-language"
            className="story-toolbar__select"
            value={language}
            onChange={e => onLanguage(e.target.value)}
            aria-label="Filter by language"
          >
            <option value="all">All</option>
            {languages.map(l => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {/* Reading length */}
        <div className="story-toolbar__field">
          <label className="story-toolbar__label" htmlFor="story-length">Reading length</label>
          <select
            id="story-length"
            className="story-toolbar__select"
            value={length}
            onChange={e => onLength(e.target.value)}
            aria-label="Filter by reading length"
          >
            {LENGTH_GROUPS.map(g => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        </div>

        {/* Sort */}
        <div className="story-toolbar__field">
          <label className="story-toolbar__label" htmlFor="story-sort">Sort stories</label>
          <select
            id="story-sort"
            className="story-toolbar__select"
            value={sort}
            onChange={e => onSort(e.target.value)}
            aria-label="Sort stories"
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}

/* =========================================================
   MAIN COMPONENT
   ========================================================= */
export default function StoryCollection({ publications = [], error = null, onOpenStory }) {
  const reduced = useReducedMotion()

  const [genre, setGenre] = useState('all')
  const [language, setLanguage] = useState('all')
  const [length, setLength] = useState('all')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  // Genre options derived from the loaded stories.
  const genres = useMemo(
    () => [...new Set(publications.flatMap((s) => (s.genres?.length ? s.genres : [s.genre])).filter(Boolean))],
    [publications]
  )

  // Language options derived from the loaded stories.
  const languages = useMemo(
    () => [...new Set(publications.map((s) => s.language).filter(Boolean))],
    [publications]
  )

  // Reset to page 1 whenever filters change.
  const filtersKey = `${genre}|${language}|${length}|${sort}`
  const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey)
  if (prevFiltersKey !== filtersKey) {
    setPrevFiltersKey(filtersKey)
    setPage(1)
  }

  const filtered = useMemo(() => {
    let list = publications.filter(s => {
      const matchGenre = genre === 'all' || (s.genres || [s.genre]).includes(genre)

      const matchLanguage = language === 'all' || s.language === language

      const group = LENGTH_GROUPS.find(g => g.id === length) || LENGTH_GROUPS[0]
      const matchLength = !group.value || s.readingTimeMinutes === group.value

      return matchGenre && matchLanguage && matchLength
    })

    // Sort
    list = [...list].sort((a, b) => {
      if (sort === 'az') return a.title.localeCompare(b.title)
      const difference = publishedTime(a) - publishedTime(b)
      return sort === 'oldest' ? difference : -difference
    })

    return list
  }, [publications, genre, language, length, sort])

  const totalPages = Math.ceil(filtered.length / STORIES_PER_PAGE)
  const safePage = Math.min(page, Math.max(1, totalPages))
  const paginated = filtered.slice((safePage - 1) * STORIES_PER_PAGE, safePage * STORIES_PER_PAGE)

  const handlePage = useCallback((p) => {
    setPage(p)
    setTimeout(() => {
      document.getElementById('stories-collection')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }, [])

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="story-collection"
      id="stories-collection"
      aria-labelledby="story-collection-heading"
    >
      <div className="container">

        {/* ---- Section header ---- */}
        <motion.header
          className="story-collection__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
        >
          <div className="story-collection__header-top">
            <h2 id="story-collection-heading" className="story-collection__title">
              Explore All Stories
            </h2>
            <p className="story-collection__title-bn">সমস্ত গল্প</p>
          </div>
          <p className="story-collection__subtitle">
            Discover stories of love, friendship, life, mystery and everything in between.
          </p>
          <div className="story-collection__count">
            <span className="story-collection__count-num">{publications.length}</span>
            <span className="story-collection__count-label">Stories Published</span>
          </div>
        </motion.header>

        {/* ---- Filter toolbar ---- */}
        <FilterToolbar
          genres={genres}
          genre={genre}
          onGenre={setGenre}
          languages={languages}
          language={language}
          onLanguage={setLanguage}
          length={length}
          onLength={setLength}
          sort={sort}
          onSort={setSort}
        />

        {/* ---- Result count ---- */}
        <p className="story-collection__result-count" role="status" aria-live="polite">
          {filtered.length > 0
            ? `Showing ${(safePage - 1) * STORIES_PER_PAGE + 1}–${Math.min(safePage * STORIES_PER_PAGE, filtered.length)} of ${filtered.length}`
            : 'No stories found'}
        </p>

        {/* ---- Grid ---- */}
        {paginated.length === 0 ? (
          <div className="story-collection__empty" role="status" aria-live="polite">
            <p className="story-collection__empty-icon" aria-hidden="true">📖</p>
            <p className="story-collection__empty-text">{error || 'No stories found.'}</p>
            {!error && (
              <>
                <p className="story-collection__empty-sub">Try a different filter.</p>
                <button
                  className="btn-ghost"
                  onClick={() => { setGenre('all'); setLanguage('all'); setLength('all'); setSort('newest') }}
                >
                  Reset filters
                </button>
              </>
            )}
          </div>
        ) : (
          <motion.div
            className="story-collection__grid"
            role="list"
            aria-label="Story collection"
            layout
          >
            {paginated.map((story, i) => (
              <div key={story.id} role="listitem">
                <StoryCard
                  story={story}
                  index={i}
                  reduced={reduced}
                  onOpen={onOpenStory}
                />
              </div>
            ))}
          </motion.div>
        )}

        {/* ---- Pagination ---- */}
        <Pagination page={safePage} totalPages={totalPages} onPage={handlePage} />

      </div>
    </section>
  )
}
