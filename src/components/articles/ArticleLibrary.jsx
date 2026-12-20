import { useState, useMemo, useCallback } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import ArticleCover from './ArticleCover'
import { ARTICLES_PER_PAGE } from './articlesData'
import './ArticleLibrary.css'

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

function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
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

function ArticleCard({ article, index, reduced, onOpen }) {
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
      className="article-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      layout
    >
      <button
        type="button"
        className="article-card__cover-button"
        onClick={() => onOpen(article)}
        aria-label={`Explore article: ${article.title}`}
      >
        <div className="article-card__cover-wrap">
          <ArticleCover article={article} />
          <span className="article-card__cover-overlay"><span>EXPLORE ARTICLE</span></span>
        </div>
        {article.featured && <span className="article-card__featured-flag">Author’s Pick</span>}
      </button>

      <div className="article-card__info">
        <span className="article-card__category">{article.category}</span>
        <h3 className="article-card__title">{article.title}</h3>
        {article.titleBn && <p className="article-card__title-bn" lang="bn">{article.titleBn}</p>}
        <p className="article-card__author">By {article.author || 'Ananda Manna'}</p>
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
    <nav className="article-pagination" aria-label="Article library pagination">
      <button
        type="button"
        className="article-pagination__arrow"
        onClick={() => onPage(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>
      <div className="article-pagination__pages">
        {pages.map((number, index) =>
          number === '…' ? (
            <span key={`ellipsis-${index}`} className="article-pagination__ellipsis" aria-hidden="true">…</span>
          ) : (
            <button
              type="button"
              key={number}
              className={`article-pagination__page${page === number ? ' active' : ''}`}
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
        className="article-pagination__arrow"
        onClick={() => onPage(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </nav>
  )
}

export default function ArticleLibrary({ publications = [], error = null, onOpenArticle }) {
  const reduced = useReducedMotion()
  const [language, setLanguage] = useState('all')
  const [format, setFormat] = useState('all')
  const [sort, setSort] = useState('featured')
  const [page, setPage] = useState(1)

  const languages = useMemo(
    () => [...new Set(publications.map((article) => article.language).filter(Boolean))],
    [publications]
  )
  const formats = useMemo(
    () => [...new Set(publications.map((article) => article.format).filter(Boolean))],
    [publications]
  )

  const filtered = useMemo(() => {
    const list = publications.filter((article) => (
      (language === 'all' || article.language === language) &&
      (format === 'all' || article.format === format)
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
  }, [publications, language, format, sort])

  const totalPages = Math.ceil(filtered.length / ARTICLES_PER_PAGE)
  const safePage = Math.min(page, Math.max(1, totalPages))
  const visibleArticles = filtered.slice(
    (safePage - 1) * ARTICLES_PER_PAGE,
    safePage * ARTICLES_PER_PAGE
  )

  const handlePage = useCallback((nextPage) => {
    setPage(nextPage)
    setTimeout(() => {
      document.getElementById('articles-collection')?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      })
    }, 50)
  }, [reduced])

  const resetFilters = () => {
    setLanguage('all')
    setFormat('all')
    setSort('featured')
    setPage(1)
  }

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="article-library"
      id="articles-collection"
      aria-labelledby="article-library-heading"
    >
      <div className="container">
        <motion.header
          className="article-library__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.45 }}
        >
          <div className="article-library__heading">
            <span className="article-library__eyebrow">THE COLLECTION</span>
            <h2 id="article-library-heading" className="article-library__title">Explore All Articles</h2>
            <p className="article-library__title-bn" lang="bn">সমস্ত প্রবন্ধ</p>
            <p className="article-library__subtitle">
              Filter by category, format or language. Find an essay that thinks the way you do.
            </p>
          </div>
          <span className="article-library__count">
            {publications.length} {publications.length === 1 ? 'ARTICLE' : 'ARTICLES'}
          </span>
        </motion.header>

        <div className="article-toolbar" role="group" aria-label="Filter articles">
          <div className="article-toolbar__field">
            <label htmlFor="article-format">Format</label>
            <select
              id="article-format"
              value={format}
              onChange={(event) => {
                setFormat(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">All formats</option>
              {formats.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>

          <div className="article-toolbar__field">
            <label htmlFor="article-language">Language</label>
            <select
              id="article-language"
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

          <div className="article-toolbar__field">
            <label htmlFor="article-sort">Sort by</label>
            <select
              id="article-sort"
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

        <p className="article-library__result-count" role="status" aria-live="polite">
          {filtered.length > 0
            ? `Showing ${(safePage - 1) * ARTICLES_PER_PAGE + 1}–${Math.min(safePage * ARTICLES_PER_PAGE, filtered.length)} of ${filtered.length} articles`
            : 'No articles match these filters'}
        </p>

        {visibleArticles.length === 0 ? (
          <div className="article-library__empty" role="status">
            <span className="article-library__empty-icon" aria-hidden="true"><ClockIcon /></span>
            <h3>{error || 'No articles found'}</h3>
            {!error && <p>Try a different filter.</p>}
            {!error && (
              <button type="button" className="btn-ghost" onClick={resetFilters}>Reset filters</button>
            )}
          </div>
        ) : (
          <motion.div className="article-library__grid" role="list" aria-label="Article collection" layout>
            {visibleArticles.map((article, index) => (
              <div key={article.id} role="listitem">
                <ArticleCard
                  article={article}
                  index={index}
                  reduced={reduced}
                  onOpen={onOpenArticle}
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
