import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { getActiveReaderTheme } from '../../hooks/useReaderTheme'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import { openRelatedItem, useRelatedSuggestions } from '../../hooks/useRelatedSuggestions'
import StoryCover from '../stories/StoryCover'
import RichBlocks, { RichLines } from '../content/RichContent'
import { getRelatedPoems } from './poetryData'
import ReviewsSection from '../ReviewsSection'
import './BookModal.css'

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function ArrowLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  )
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

function StarIcon({ filled = true }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5"
      strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  )
}

function ShareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  )
}

function Rating({ value, count }) {
  if (!value) {
    return <span className="book-details__not-rated">Not yet rated</span>
  }

  return (
    <span
      className="book-details__rating"
      aria-label={`${value} out of 5${count === undefined ? '' : ` from ${count} ratings`}`}
    >
      <span className="book-details__stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={star <= Math.round(value) ? 'is-filled' : ''}>
            <StarIcon filled={star <= Math.round(value)} />
          </span>
        ))}
      </span>
      <strong>{value.toFixed(1)}</strong>
      {count !== undefined && <span>({count})</span>}
    </span>
  )
}

function RelatedPoems({ poem, books, onSelectBook }) {
  const related = useRelatedSuggestions(getRelatedPoems(poem, books, 5), poem.id, 5)
  if (related.length === 0) return null

  return (
    <section className="book-details__related" aria-labelledby="related-poems-heading">
      <header>
        <h3 id="related-poems-heading">You May Also Like</h3>
      </header>
      <div className="book-details__related-grid">
        {related.map((item) => (
          <button
            type="button"
            className="book-details__related-card"
            key={item.id}
            onClick={() => openRelatedItem(item, poem.type ?? 'poem', onSelectBook)}
            aria-label={`Explore poem: ${item.title}`}
          >
            <StoryCover story={item} className="book-details__related-cover" />
            <span className="book-details__related-body">
              <strong className="book-details__related-title">{item.title}</strong>
              <Rating value={Number(item.rating ?? item.averageRating) || undefined} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function DetailsView({ book, tab, onTabChange, onStartReading, onSelectBook, books }) {
  return (
    <div className="book-modal__scroll" data-details-scroll>
      <div className="book-details__hero">
        <div className="book-details__cover-wrap">
          <StoryCover story={book} className="book-details__cover" loading="eager" />
        </div>

        <div className="book-details__identity">
          <span className="book-details__eyebrow">Poem Collection</span>
          <div className="book-details__badges">
            <span className="book-details__collection">{book.collection}</span>
            <span>Bengali</span>
          </div>

          <h2 id="book-modal-title" className="book-details__title">{book.title}</h2>
          {book.titleEn && <p className="book-details__title-bn">{book.titleEn}</p>}
          <p className="book-details__author">Written by {book.author || 'Ananda Manna'}</p>
          <p className="book-details__summary">{book.description}</p>

          <div className="book-details__facts">
            <span><strong>{book.year}</strong> Published</span>
            <span><strong>{book.readingTime}</strong> Reading time</span>
            <Rating value={book.rating} count={book.ratingCount} />
          </div>

          <div className="book-details__actions">
            <button type="button" className="btn-primary" onClick={onStartReading}>
              <BookIcon />
              Read Poem
            </button>
            <button type="button" className="btn-outline" onClick={() => onTabChange('reviews')}>
              View Reviews
            </button>
          </div>
        </div>
      </div>

      <div className="book-details__divider" aria-hidden="true">
        <span />
        <i>✦</i>
        <span />
      </div>

      <div className="book-details__tabs" role="tablist" aria-label="Poem information">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'reviews', label: 'Reviews' },
        ].map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            id={`book-tab-${item.id}`}
            aria-controls={`book-panel-${item.id}`}
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
            {item.id === 'reviews' && book.rating > 0 && <span>{(book.reviews || []).length}</span>}
          </button>
        ))}
      </div>

      <div
        className="book-details__panel"
        role="tabpanel"
        id={`book-panel-${tab}`}
        aria-labelledby={`book-tab-${tab}`}
      >
        {tab === 'overview' && (
          <div className="book-details__overview">
            <section className="book-details__synopsis">
              <h3>About This Poem</h3>
              <p>{book.description}</p>
            </section>
          </div>
        )}

        {tab === 'reviews' && <ReviewsSection publication={book} />}
      </div>

      <RelatedPoems poem={book} books={books} onSelectBook={onSelectBook} />
    </div>
  )
}

function ReaderView({ book, fontStep, theme, scrollRef, books, onSelectBook }) {
  return (
    <div className={`book-reader book-reader--theme-${theme}`}>
      <div className="book-reader__scroll" ref={scrollRef}>
        <article className="book-reader__article" aria-label="Poem">
          <header className="book-reader__poem-header">
            <span>{book.collection} · {book.year} · Poem</span>
            <h2 id="book-modal-title">{book.title}</h2>
            {book.titleEn && <p>{book.titleEn}</p>}
          </header>

          <div className="book-reader__ornament" aria-hidden="true">
            <span /> <b>✦</b> <span />
          </div>

          {book.poemTitle && <h3 className="book-reader__poem-title">{book.poemTitle}</h3>}

          <div className={`book-reader__poem book-reader__poem--${fontStep}`} lang="bn" aria-label="Full poem text">
            {Array.isArray(book.blocks) && book.blocks.length ? (
              <RichBlocks
                blocks={book.blocks}
                classNames={{ paragraph: 'book-reader__line' }}
                splitParagraphs
                breakClassName="book-reader__stanza-break"
              />
            ) : (
              <RichLines
                lines={
                  Array.isArray(book.richLines) && book.richLines.length
                    ? book.richLines
                    : (book.lines || []).map((line) => (line === '' ? [] : [{ text: line }]))
                }
                lineClassName="book-reader__line"
                breakClassName="book-reader__stanza-break"
              />
            )}
          </div>

          <div className="book-reader__poem-end" aria-hidden="true">✦</div>

          {book.description && (
            <aside className="book-reader__note">
              <h3 className="book-reader__note-heading">কবির কথা</h3>
              <p className="book-reader__note-text">{book.description}</p>
            </aside>
          )}

          {((book.tags?.length || 0) > 0 || book.mood) && (
            <div className="book-reader__tags">
              {(book.tags || []).map((tag) => (
                <span key={tag} className="book-reader__tag">{tag}</span>
              ))}
              {book.mood && <span className="book-reader__mood-tag">{book.mood}</span>}
            </div>
          )}
        </article>

        <RelatedPoems poem={book} books={books} onSelectBook={onSelectBook} />
      </div>
    </div>
  )
}

const FONT_STEPS = [
  { id: 'small', label: 'A', title: 'Small text' },
  { id: 'medium', label: 'A+', title: 'Medium text' },
  { id: 'large', label: 'A++', title: 'Large text' },
]

const THEMES = [
  { id: 'paper', label: 'Paper' },
  { id: 'white', label: 'White' },
  { id: 'dark', label: 'Dark' },
]

function BookExperience({ book, onClose, books, onSelectBook }) {
  const reduced = useReducedMotion()
  const dialogRef = useRef(null)
  const scrollRef = useRef(null)
  const closeRef = useRef(null)
  const [view, setView] = useState('details')
  const [detailsTab, setDetailsTab] = useState('overview')
  const [fontStep, setFontStep] = useState('medium')
  /* Open in the site's current mode: a dark site opens the pop-up dark. */
  const [theme, setTheme] = useState(() => (getActiveReaderTheme() === 'dark' ? 'dark' : 'paper'))
  const [progress, setProgress] = useState(0)
  const [toast, setToast] = useState('')

  const scrollToTop = useCallback(() => {
    dialogRef.current?.querySelector('.book-modal__scroll, .book-reader__scroll')?.scrollTo({
      top: 0,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [reduced])

  const handleStartReading = () => {
    setView('reader')
    setProgress(0)
    requestAnimationFrame(scrollToTop)
  }

  const handleBackToDetails = useCallback(() => {
    setView('details')
    requestAnimationFrame(scrollToTop)
  }, [scrollToTop])

  useEffect(() => {
    /* Remember the card the reader opened this from, plus its scroll offset,
       so closing the pop-up puts them back exactly there. */
    const origin = captureOrigin()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    return () => {
      document.body.style.overflow = previousOverflow
      restoreOrigin(origin)
    }
  }, [])

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        if (view === 'reader') handleBackToDetails()
        else onClose()
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll(
          'button:not(:disabled), a[href], input, select, [tabindex="0"]'
        )].filter((element) => element.offsetParent !== null)
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [view, onClose, handleBackToDetails])

  useEffect(() => {
    if (view !== 'reader') return undefined
    const element = dialogRef.current?.querySelector('.book-reader__scroll')
    if (!element) return undefined

    const updateProgress = () => {
      const maxScroll = element.scrollHeight - element.clientHeight
      const withinPoem = maxScroll > 0 ? Math.min(1, element.scrollTop / maxScroll) : 1
      setProgress(Math.min(100, withinPoem * 100))
    }

    element.addEventListener('scroll', updateProgress, { passive: true })
    updateProgress()
    return () => element.removeEventListener('scroll', updateProgress)
  }, [view])

  useEffect(() => {
    if (!toast) return undefined
    const timeout = setTimeout(() => setToast(''), 1800)
    return () => clearTimeout(timeout)
  }, [toast])

  const cycleTheme = () => {
    const currentIndex = THEMES.findIndex((item) => item.id === theme)
    setTheme(THEMES[(currentIndex + 1) % THEMES.length].id)
  }

  const handleShare = async () => {
    const data = {
      title: book.title,
      text: book.description,
      url: window.location.href,
    }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(`${book.title} — ${window.location.href}`)
        setToast('Link copied')
      }
    } catch {
      // Native share dismissal does not require an error message.
    }
  }

  const currentTheme = THEMES.find((item) => item.id === theme)

  return (
    <div
      className="book-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        className={`book-modal book-modal--theme-${theme} book-modal--${view}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        initial={{ opacity: 0, y: reduced ? 0 : 22, scale: reduced ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduced ? 0 : 12, scale: reduced ? 1 : 0.985 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <header className="book-modal__toolbar">
          <div className="book-modal__toolbar-left">
            {view === 'reader' ? (
              <button type="button" className="book-modal__back" onClick={handleBackToDetails}>
                <ArrowLeftIcon /> <span>Book details</span>
              </button>
            ) : (
              <span className="book-modal__toolbar-label"><BookIcon /> Book Library</span>
            )}
            <span className="book-modal__toolbar-title">{book.title}</span>
          </div>

          <div className="book-modal__toolbar-right">
            {view === 'reader' && (
              <>
                <div className="book-modal__font-controls" role="group" aria-label="Text size">
                  {FONT_STEPS.map((step) => (
                    <button
                      type="button"
                      key={step.id}
                      className={fontStep === step.id ? 'active' : ''}
                      onClick={() => setFontStep(step.id)}
                      aria-label={step.title}
                      aria-pressed={fontStep === step.id}
                      title={step.title}
                    >
                      {step.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="book-modal__toolbar-button"
                  onClick={cycleTheme}
                  aria-label={`Reading theme: ${currentTheme.label}. Change theme`}
                  title={`Theme: ${currentTheme.label}`}
                >
                  <span className={`book-modal__theme-dot is-${theme}`} aria-hidden="true" />
                </button>
                <button type="button" className="book-modal__toolbar-button" onClick={handleShare} aria-label="Share poem" title="Share poem">
                  <ShareIcon />
                </button>
              </>
            )}
            <button
              type="button"
              className="book-modal__close"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close poem"
            >
              <CloseIcon />
            </button>
          </div>

          {view === 'reader' && (
            <div
              className="book-modal__progress"
              role="progressbar"
              aria-label="Reading progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
          )}
        </header>

        {view === 'details' ? (
          <DetailsView
            book={book}
            tab={detailsTab}
            onTabChange={setDetailsTab}
            onStartReading={handleStartReading}
            onSelectBook={onSelectBook}
            books={books}
          />
        ) : (
          <ReaderView
            book={book}
            fontStep={fontStep}
            theme={theme}
            progress={progress}
            scrollRef={scrollRef}
            books={books}
            onSelectBook={onSelectBook}
          />
        )}

        {toast && <div className="book-modal__toast" role="status">{toast}</div>}
      </motion.div>
    </div>
  )
}

export default function BookModal({ book, onClose, books = [], onSelectBook }) {
  return (
    <AnimatePresence>
      {book && (
        <motion.div
          key="book-modal-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ position: 'fixed', inset: 0, zIndex: 620 }}
        >
          <BookExperience
            key={book.id}
            book={book}
            onClose={onClose}
            books={books}
            onSelectBook={onSelectBook}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
