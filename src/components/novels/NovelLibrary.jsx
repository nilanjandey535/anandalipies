import { useState, useMemo, useCallback } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import NovelCover from './NovelCover'
import { NOVELS_PER_PAGE } from './novelsData'
import './NovelLibrary.css'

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

function BookIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  )
}

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured First' },
  { id: 'newest', label: 'Newest First' },
  { id: 'oldest', label: 'Oldest First' },
  { id: 'az', label: 'Title (A–Z)' },
]

/* Sort key for date ordering. Uses the ISO `date` the API always provides
   (it falls back to created_at) instead of the localized display string,
   which is null/unparseable when `published_at` is missing. */
function publishedTime(item) {
  const value = item.date ?? item.publishedAt
  const time = value ? new Date(value).getTime() : 0
  return Number.isNaN(time) ? 0 : time
}

function NovelCard({ novel, index, reduced, onOpen }) {
  const variants = {
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1], delay: Math.min(index * 0.05, 0.3) },
    },
  }

  return (
    <motion.article
      className="novel-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      layout
    >
      <button
        type="button"
        className="novel-card__cover-button"
        onClick={() => onOpen(novel)}
        aria-label={`Explore novel: ${novel.title}`}
      >
        <div className="novel-card__cover-wrap">
          <NovelCover novel={novel} />
          <span className="novel-card__cover-overlay"><span>EXPLORE NOVEL</span></span>
        </div>
        {novel.featured && <span className="novel-card__featured-flag">Author’s Pick</span>}
      </button>

      <div className="novel-card__info">
        <span className="novel-card__genre">{novel.genre}</span>
        <h3 className="novel-card__title">{novel.title}</h3>
        {novel.titleBn && <p className="novel-card__title-bn" lang="bn">{novel.titleBn}</p>}
        <p className="novel-card__author">By {novel.author || 'Ananda Manna'}</p>
      </div>
    </motion.article>
  )
}

function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null

  const pages = []
  for (let number = 1; number <= totalPages; number += 1) {
    if (number === 1 || number === totalPages || Math.abs(number - page) <= 1) {
      pages.push(number)
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…')
    }
  }

  return (
    <nav className="novel-pagination" aria-label="Novel library pagination">
      <button
        type="button"
        className="novel-pagination__arrow"
        onClick={() => onPage(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>
      <div className="novel-pagination__pages">
        {pages.map((number, index) =>
          number === '…' ? (
            <span key={`ellipsis-${index}`} className="novel-pagination__ellipsis" aria-hidden="true">…</span>
          ) : (
            <button
              type="button"
              key={number}
              className={`novel-pagination__page${page === number ? ' active' : ''}`}
              onClick={() => onPage(number)}
              aria-label={`Page ${number}`}
              aria-current={page === number ? 'page' : undefined}
            >
              {number}
            </button>
          )
        )}
      </div>
      <button
        type="button"
        className="novel-pagination__arrow"
        onClick={() => onPage(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </nav>
  )
}

export default function NovelLibrary({ publications = [], error = null, onOpenNovel }) {
  const reduced = useReducedMotion()
  const [genre, setGenre] = useState('all')
  const [language, setLanguage] = useState('all')
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState('featured')
  const [page, setPage] = useState(1)

  const genres = useMemo(
    () => [...new Set(
      publications
        .flatMap((novel) => (novel.genres?.length ? novel.genres : [novel.genre]))
        .filter(Boolean)
    )],
    [publications]
  )
  const languages = useMemo(
    () => [...new Set(publications.map((novel) => novel.language).filter(Boolean))],
    [publications]
  )
  const statuses = useMemo(
    () => [...new Set(publications.map((novel) => novel.status).filter(Boolean))],
    [publications]
  )

  const filtered = useMemo(() => {
    const list = publications.filter((novel) => (
      (genre === 'all' || (novel.genres || [novel.genre]).includes(genre)) &&
      (language === 'all' || novel.language === language) &&
      (status === 'all' || novel.status === status)
    ))

    return list.sort((a, b) => {
      if (sort === 'az') return a.title.localeCompare(b.title)
      if (sort === 'featured') {
        return Number(b.featured) - Number(a.featured) ||
          publishedTime(b) - publishedTime(a)
      }
      const difference = publishedTime(b) - publishedTime(a)
      return sort === 'oldest' ? -difference : difference
    })
  }, [publications, genre, language, status, sort])

  const totalPages = Math.ceil(filtered.length / NOVELS_PER_PAGE)
  const safePage = Math.min(page, Math.max(1, totalPages))
  const visibleNovels = filtered.slice(
    (safePage - 1) * NOVELS_PER_PAGE,
    safePage * NOVELS_PER_PAGE
  )

  const handlePage = useCallback((nextPage) => {
    setPage(nextPage)
    setTimeout(() => {
      document.getElementById('novels-collection')?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      })
    }, 50)
  }, [reduced])

  const resetFilters = () => {
    setGenre('all')
    setLanguage('all')
    setStatus('all')
    setSort('featured')
    setPage(1)
  }

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="novel-library"
      id="novels-collection"
      aria-labelledby="novel-library-heading"
    >
      <div className="container">
        <motion.header
          className="novel-library__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.45 }}
        >
          <div className="novel-library__heading">
            <span className="novel-library__eyebrow">THE COLLECTION</span>
            <h2 id="novel-library-heading" className="novel-library__title">Explore All Novels</h2>
            <p className="novel-library__title-bn" lang="bn">সমস্ত উপন্যাস</p>
            <p className="novel-library__subtitle">
              Filter by genre, language or status. Find a world that feels like yours.
            </p>
          </div>
          <span className="novel-library__count">
            {publications.length} {publications.length === 1 ? 'NOVEL' : 'NOVELS'}
          </span>
        </motion.header>

        <div className="novel-toolbar" role="group" aria-label="Filter novels">
          <div className="novel-toolbar__field">
            <label htmlFor="novel-genre">Genre</label>
            <select
              id="novel-genre"
              value={genre}
              onChange={(event) => {
                setGenre(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All genres</option>
              {genres.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>

          <div className="novel-toolbar__field">
            <label htmlFor="novel-language">Language</label>
            <select
              id="novel-language"
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All languages</option>
              {languages.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>

          <div className="novel-toolbar__field">
            <label htmlFor="novel-status">Publication status</label>
            <select
              id="novel-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All statuses</option>
              {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>

          <div className="novel-toolbar__field">
            <label htmlFor="novel-sort">Sort by</label>
            <select
              id="novel-sort"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value)
                setPage(1)
              }}
            >
              {SORT_OPTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
        </div>

        <p className="novel-library__result-count" role="status" aria-live="polite">
          {filtered.length > 0
            ? `Showing ${(safePage - 1) * NOVELS_PER_PAGE + 1}–${Math.min(safePage * NOVELS_PER_PAGE, filtered.length)} of ${filtered.length} novels`
            : 'No novels match these filters'}
        </p>

        {visibleNovels.length === 0 ? (
          <div className="novel-library__empty" role="status">
            <span className="novel-library__empty-icon" aria-hidden="true"><BookIcon /></span>
            <h3>{error || 'No novels found'}</h3>
            {!error && <p>Try a different filter.</p>}
            {!error && (
              <button type="button" className="btn-ghost" onClick={resetFilters}>Reset filters</button>
            )}
          </div>
        ) : (
          <motion.div className="novel-library__grid" role="list" aria-label="Novel collection" layout>
            {visibleNovels.map((novel, index) => (
              <div key={novel.id} role="listitem">
                <NovelCard
                  novel={novel}
                  index={index}
                  reduced={reduced}
                  onOpen={onOpenNovel}
                />
              </div>
            ))}
          </motion.div>
        )}

        <Pagination page={safePage} totalPages={totalPages} onPage={handlePage} />
      </div>
    </section>
  )
}
