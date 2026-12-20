
import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import './BookLibrary.css'

// Poems shown per page in the library grid.
const POEMS_PER_PAGE = 7

// Filter + sort option lists. `all` shows every poem, including ones without a
// stored value. Length and language values match the `poem_length` ('short' |
// 'long') and `language` ('English' | 'Bengali') columns.
const LENGTH_OPTIONS = [
  { value: 'all', label: 'All lengths' },
  { value: 'short', label: 'Short' },
  { value: 'long', label: 'Long' },
]

const LANGUAGE_OPTIONS = [
  { value: 'all', label: 'All languages' },
  { value: 'English', label: 'English' },
  { value: 'Bengali', label: 'Bengali' },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'az', label: 'Title (A–Z)' },
]

// Page numbers to render, with '…' gaps for long ranges.
function pageNumbers(current, total) {
  const pages = []
  for (let i = 1; i <= total; i += 1) {
    if (i === 1 || i === total || Math.abs(i - current) <= 1) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…')
    }
  }
  return pages
}

/* Sort key for date ordering. Uses the ISO `date` the API always provides
   (it falls back to created_at) instead of the localized display string,
   which is null/unparseable when `published_at` is missing. */
function publishedTime(item) {
  const value = item.date ?? item.publishedAt
  const time = value ? new Date(value).getTime() : 0
  return Number.isNaN(time) ? 0 : time
}

// A single toolbar field (label + select), matching the other libraries.
function FilterField({ id, label, value, onChange, options, ariaLabel }) {
  return (
    <div className="book-library__field">
      <label className="book-library__field-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        className="book-library__select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  )
}

export default function BookLibrary({
  initialBooks = [],
  error = null,
  isAuthor = false,
  onBooksChange,
  onOpenBook
}) {
  const reduced = useReducedMotion()
  const [books, setBooks] = useState(initialBooks)
  const [page, setPage] = useState(1)
  const [lengthFilter, setLengthFilter] = useState('all')
  const [languageFilter, setLanguageFilter] = useState('all')
  const [sort, setSort] = useState('newest')

  // Keep the grid in sync when the library data arrives from the API.
  const [prevInitialBooks, setPrevInitialBooks] = useState(initialBooks)
  if (prevInitialBooks !== initialBooks) {
    setPrevInitialBooks(initialBooks)
    setBooks(initialBooks)
    setPage(1)
  }

  // Go back to the first page whenever a filter or sort changes.
  const filtersKey = `${lengthFilter}|${languageFilter}|${sort}`
  const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey)
  if (prevFiltersKey !== filtersKey) {
    setPrevFiltersKey(filtersKey)
    setPage(1)
  }

  const filtered = useMemo(() => {
    const list = books.filter((book) => {
      const matchLength = lengthFilter === 'all' || book.poemLength === lengthFilter
      const matchLanguage = languageFilter === 'all' || book.language === languageFilter
      return matchLength && matchLanguage
    })

    return list.sort((a, b) => {
      if (sort === 'az') return a.title.localeCompare(b.title)
      const difference = publishedTime(a) - publishedTime(b)
      return sort === 'oldest' ? difference : -difference
    })
  }, [books, lengthFilter, languageFilter, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / POEMS_PER_PAGE))
  const currentPage = Math.min(page, totalPages)
  const paginated = filtered.slice(
    (currentPage - 1) * POEMS_PER_PAGE,
    currentPage * POEMS_PER_PAGE
  )

  const updateBooks = (updatedBooks) => {
    setBooks(updatedBooks)
    onBooksChange?.(updatedBooks)
  }

  // Upload or replace a book cover
  const handleCoverUpload = (bookId, event) => {
    const file = event.target.files?.[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file.')
      event.target.value = ''
      return
    }

    // Limit image size to 5 MB
    if (file.size > 5 * 1024 * 1024) {
      alert('Image size must be less than 5 MB.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      const updatedBooks = books.map((book) =>
        book.id === bookId
          ? { ...book, coverImage: reader.result }
          : book
      )

      updateBooks(updatedBooks)
    }

    reader.onerror = () => {
      alert('Unable to read this image.')
    }

    reader.readAsDataURL(file)
    event.target.value = ''
  }

  // Remove book cover
  const handleRemoveCover = (bookId) => {
    const updatedBooks = books.map((book) =>
      book.id === bookId
        ? { ...book, coverImage: null }
        : book
    )

    updateBooks(updatedBooks)
  }

  return (
    <section className="book-library" id="poetry-collection">

      {/* Library heading */}
      <div className="book-library__header">
        <div>
          <span className="book-library__eyebrow">
            THE COLLECTION
          </span>

          <h2 className="book-library__heading">
            Books & Collections
          </h2>

          <p className="book-library__description">
            Explore the literary world through words, emotions and stories.
          </p>
        </div>

        <span className="book-library__count">
          {books.length} {books.length === 1 ? 'BOOK' : 'BOOKS'}
        </span>
      </div>

      {/* Length, language & sort filters */}
      {books.length > 0 && (
        <div className="book-library__toolbar" role="group" aria-label="Filter and sort poems">
          <FilterField
            id="book-length"
            label="Length"
            value={lengthFilter}
            onChange={setLengthFilter}
            options={LENGTH_OPTIONS}
            ariaLabel="Filter poems by length"
          />

          <FilterField
            id="book-language"
            label="Language"
            value={languageFilter}
            onChange={setLanguageFilter}
            options={LANGUAGE_OPTIONS}
            ariaLabel="Filter poems by language"
          />

          <FilterField
            id="book-sort"
            label="Sort by"
            value={sort}
            onChange={setSort}
            options={SORT_OPTIONS}
            ariaLabel="Sort poems"
          />
        </div>
      )}

      {/* Book grid */}
      {books.length === 0 ? (
        <div className="book-library__empty" role={error ? 'alert' : undefined}>
          <span>✦</span>
          <h3>{error || 'No books available yet'}</h3>
          {!error && <p>Your literary collection will appear here.</p>}
        </div>
      ) : paginated.length === 0 ? (
        <div className="book-library__empty">
          <span>✦</span>
          <h3>No poems match this filter</h3>
          <p>Try a different filter.</p>
        </div>
      ) : (
        <motion.div className="book-library__grid" layout>

          {paginated.map((book, index) => (
            <motion.article
              className="book-card"
              key={book.id}
              layout
              variants={{
                hidden: { opacity: 0, y: reduced ? 0 : 20 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: {
                    duration: 0.4,
                    ease: [0.25, 0.1, 0.25, 1],
                    delay: Math.min(index * 0.05, 0.3),
                  },
                },
              }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.12 }}
            >

              {/* Cover */}
              <button
                type="button"
                className="book-card__cover-button"
                onClick={() => onOpenBook?.(book)}
                aria-label={`Open ${book.title}`}
              >
                <div className="book-card__cover">

                  {book.coverImage ? (
                    <img
                      src={book.coverImage}
                      alt={`${book.title} book cover`}
                      className="book-card__image"
                      loading="lazy"
                    />
                  ) : (
                    <div className="book-card__placeholder">
                      <span className="book-card__placeholder-icon">
                        ✦
                      </span>
                      <span>BOOK COVER</span>
                    </div>
                  )}

                  <div className="book-card__cover-overlay">
                    <span>EXPLORE BOOK</span>
                  </div>

                </div>
              </button>

              {/* Book information */}
              <div className="book-card__info">

                <h3 className="book-card__title">
                  {book.title}
                </h3>

                {book.titleEn && (
                  <p className="book-card__subtitle">
                    {book.titleEn}
                  </p>
                )}

                <p className="book-card__author">
                  {book.author || 'Ananda Manna'}
                </p>

                {book.collection && (
                  <span className="book-card__collection">
                    {book.collection}
                  </span>
                )}

              </div>

              {/* Author-only cover management */}
              {isAuthor && (
                <div className="book-card__admin">

                  <label className="book-card__upload">
                    <span>
                      {book.coverImage ? 'Replace Cover' : 'Upload Cover'}
                    </span>

                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) =>
                        handleCoverUpload(book.id, event)
                      }
                    />
                  </label>

                  {book.coverImage && (
                    <button
                      type="button"
                      className="book-card__remove"
                      onClick={() => handleRemoveCover(book.id)}
                    >
                      Remove
                    </button>
                  )}

                </div>
              )}

            </motion.article>
          ))}

        </motion.div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="book-library__pagination" aria-label="Poems pagination">

          <button
            type="button"
            className="book-library__page-btn"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            ‹
          </button>

          {pageNumbers(currentPage, totalPages).map((p, index) =>
            p === '…' ? (
              <span
                key={`gap-${index}`}
                className="book-library__page-gap"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`book-library__page${currentPage === p ? ' active' : ''}`}
                onClick={() => setPage(p)}
                aria-label={`Page ${p}`}
                aria-current={currentPage === p ? 'page' : undefined}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            className="book-library__page-btn"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage === totalPages}
            aria-label="Next page"
          >
            ›
          </button>

        </nav>
      )}

    </section>
  )
}
