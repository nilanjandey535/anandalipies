import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { getActiveReaderTheme } from '../../hooks/useReaderTheme'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import { openRelatedItem, useRelatedSuggestions } from '../../hooks/useRelatedSuggestions'
import NovelCover from './NovelCover'
import { getRelatedNovels } from './novelsData'
import ReviewsSection from '../ReviewsSection'
import RichBlocks from '../content/RichContent'
import PublicationToc from '../publication/PublicationToc'
import './NovelModal.css'
import './NovelReader.css'

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function ArrowRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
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

function ListIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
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

function StatusBadge({ status }) {
  if (!status) return null
  return <span className={`novel-details__status is-${status.toLowerCase()}`}>{status}</span>
}

function Rating({ value, count }) {
  if (!value) {
    return <span className="novel-details__not-rated">Not yet rated</span>
  }

  return (
    <span
      className="novel-details__rating"
      aria-label={`${value} out of 5${count === undefined ? '' : ` from ${count} ratings`}`}
    >
      <span className="novel-details__stars" aria-hidden="true">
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

/* Chapters tab — the shared, cursor-paginated Table of Contents so the pop-up
   shows the same latest-release notice and time-stamped chapter grid as the
   publication page. Chapter numbers map back to the loaded reader indexes. */
function ChapterSelection({ novel, onSelectChapter }) {
  const chapters = novel.chapters || []

  return (
    <PublicationToc
      slug={novel.slug}
      type="novel"
      total={chapters.length}
      title={novel.title}
      publishedAt={novel.publishedAt}
      onOpenChapter={(number) => {
        const index = chapters.findIndex((chapter) => chapter.number === number)
        onSelectChapter(index >= 0 ? index : 0)
      }}
    />
  )
}

function RelatedNovels({ novel, novels, onSelectNovel }) {
  const related = useRelatedSuggestions(getRelatedNovels(novel, 5, novels), novel.id, 5)
  if (related.length === 0) return null

  return (
    <section className="novel-details__related" aria-labelledby="related-novels-heading">
      <header>
        <h3 id="related-novels-heading">You May Also Like</h3>
      </header>
      <div className="novel-details__related-grid">
        {related.map((item) => (
          <button
            type="button"
            className="novel-details__related-card"
            key={item.id}
            onClick={() => openRelatedItem(item, novel.type ?? 'novel', onSelectNovel)}
            aria-label={`Explore novel: ${item.title}`}
          >
            <NovelCover novel={item} className="novel-details__related-cover" />
            <span className="novel-details__related-body">
              <strong className="novel-details__related-title">{item.title}</strong>
              <Rating value={Number(item.rating ?? item.averageRating) || undefined} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function DetailsView({ novel, novels, tab, onTabChange, onStartReading, onSelectChapter, onSelectNovel }) {
  return (
    <div className="novel-modal__scroll" data-details-scroll>
      <div className="novel-details__hero">
        <div className="novel-details__cover-wrap">
          <NovelCover novel={novel} className="novel-details__cover" loading="eager" />
        </div>

        <div className="novel-details__identity">
          <span className="novel-details__eyebrow">Novel Collection</span>
          <div className="novel-details__badges">
            <span className="novel-details__genre">{novel.genre}</span>
            <span>{novel.language}</span>
            <StatusBadge status={novel.status} />
          </div>

          <h2 id="novel-modal-title" className="novel-details__title">{novel.title}</h2>
          {novel.titleBn && <p className="novel-details__title-bn" lang="bn">{novel.titleBn}</p>}
          <p className="novel-details__author">Written by {novel.author || 'Ananda Manna'}</p>
          <p className="novel-details__summary">{novel.description}</p>
          {novel.descriptionBn && (
            <p className="novel-details__summary-bn" lang="bn">{novel.descriptionBn}</p>
          )}

          <div className="novel-details__facts">
            <span><strong>{novel.chapters.length}</strong> Chapters</span>
            {novel.pages ? <span><strong>{novel.pages}</strong> Pages</span> : null}
            <span><strong>{novel.year}</strong> Published</span>
            <Rating value={novel.rating} count={novel.ratingCount} />
          </div>

          <div className="novel-details__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={onStartReading}
              disabled={novel.status === 'Upcoming'}
            >
              <BookIcon />
              {novel.status === 'Upcoming' ? 'Coming Soon' : 'Start Reading'}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => onTabChange('chapters')}
            >
              View Chapters
            </button>
          </div>
        </div>
      </div>

      <div className="novel-details__divider" aria-hidden="true">
        <span />
        <i>✦</i>
        <span />
      </div>

      <div className="novel-details__tabs" role="tablist" aria-label="Novel information">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'chapters', label: 'Chapters' },
          { id: 'reviews', label: 'Reviews' },
        ].map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            id={`novel-tab-${item.id}`}
            aria-controls={`novel-panel-${item.id}`}
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
            {item.id === 'reviews' && novel.rating > 0 && <span>{novel.reviews.length}</span>}
          </button>
        ))}
      </div>

      <div
        className="novel-details__panel"
        role="tabpanel"
        id={`novel-panel-${tab}`}
        aria-labelledby={`novel-tab-${tab}`}
      >
        {tab === 'overview' && (
          <div className="novel-details__overview">
            <section className="novel-details__synopsis">
              <h3>About This Novel</h3>
              <p>{novel.description}</p>
              <p lang="bn">{novel.descriptionBn}</p>
            </section>

            <section className="novel-details__characters">
              <h3>Characters</h3>
              <div className="novel-details__character-grid">
                {novel.characters.map((character) => (
                  <article key={character.name} className="novel-details__character">
                    <span className="novel-details__character-avatar" aria-hidden="true">
                      {character.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}
                    </span>
                    <div>
                      <h4>{character.name}</h4>
                      {character.nameBn && <p lang="bn">{character.nameBn}</p>}
                      <span>{character.role}</span>
                      {character.description && (
                        <p className="novel-details__character-desc">{character.description}</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'chapters' && (
          <ChapterSelection novel={novel} onSelectChapter={onSelectChapter} />
        )}

        {tab === 'reviews' && <ReviewsSection publication={novel} />}
      </div>

      <RelatedNovels novel={novel} novels={novels} onSelectNovel={onSelectNovel} />
    </div>
  )
}

function ReaderSidebar({ novel, activeChapter, open, onClose, onSelectChapter, progress }) {
  return (
    <>
      <button
        type="button"
        className={`novel-reader__sidebar-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-label="Close chapter navigation"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`novel-reader__sidebar${open ? ' is-open' : ''}`} aria-label="Novel contents">
        <header className="novel-reader__sidebar-header">
          <div>
            <span>Contents</span>
            <strong>{novel.title}</strong>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chapter navigation">
            <CloseIcon />
          </button>
        </header>

        <div className="novel-reader__sidebar-scroll">
          <section className="novel-reader__sections">
            <h3>In This Novel</h3>
            <p>Chapters</p>
            <ol>
              {novel.volumes.flatMap((volume) => volume.chapterIndexes).map((chapterIndex) => {
                const chapter = novel.chapters[chapterIndex]
                const upcoming = chapter.status === 'upcoming'
                return (
                  <li key={chapter.number}>
                    <button
                      type="button"
                      className={activeChapter === chapterIndex ? 'active' : ''}
                      onClick={() => onSelectChapter(chapterIndex)}
                      disabled={upcoming}
                      aria-current={activeChapter === chapterIndex ? 'true' : undefined}
                    >
                      <span>{String(chapter.number).padStart(2, '0')}</span>
                      <span>
                        <strong>{chapter.title}</strong>
                        <small lang="bn">{chapter.titleBn}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        </div>

        <div className="novel-reader__sidebar-progress">
          <span>Reading progress</span>
          <strong>{Math.round(progress)}%</strong>
          <div><span style={{ width: `${progress}%` }} /></div>
        </div>
      </aside>
    </>
  )
}

function ReaderView({
  novel,
  novels,
  activeChapter,
  fontStep,
  theme,
  sidebarOpen,
  progress,
  scrollRef,
  onSelectChapter,
  onSidebarOpen,
  onSidebarClose,
  onSelectNovel,
  onFinish,
}) {
  const chapter = novel.chapters[activeChapter]
  const volume = novel.volumes.find((item) => item.chapterIndexes.includes(activeChapter))
  const publishedIndexes = novel.chapters
    .map((item, index) => (item.status === 'upcoming' ? -1 : index))
    .filter((index) => index >= 0)
  const publishedPosition = publishedIndexes.indexOf(activeChapter)
  const previousChapterIndex = publishedIndexes[publishedPosition - 1]
  const nextChapterIndex = publishedIndexes[publishedPosition + 1]
  const isLastPublishedChapter = nextChapterIndex === undefined

  return (
    <div className={`novel-reader novel-reader--theme-${theme}`}>
      <ReaderSidebar
        novel={novel}
        activeChapter={activeChapter}
        open={sidebarOpen}
        onClose={onSidebarClose}
        onSelectChapter={onSelectChapter}
        progress={progress}
      />

      <div className="novel-reader__scroll" ref={scrollRef}>
        <article className="novel-reader__article" aria-label="Novel chapter">
          <header className="novel-reader__chapter-header">
            <span>
              {volume?.title} · {volume?.subtitle} · Chapter {chapter.number}
            </span>
            <h2 id="novel-modal-title">{chapter.title}</h2>
            <p lang="bn">{chapter.titleBn}</p>
          </header>

          <div className="novel-reader__ornament" aria-hidden="true">
            <span /> <b>✦</b> <span />
          </div>

          <div className={`novel-reader__prose novel-reader__prose--${fontStep}`}>
            <RichBlocks
              blocks={
                Array.isArray(chapter.blocks) && chapter.blocks.length
                  ? chapter.blocks
                  : (chapter.paragraphs || []).map((text) => ({ type: 'paragraph', text }))
              }
              classNames={{
                heading: 'novel-reader__content-heading',
                blockquote: 'novel-reader__content-quote',
                image: 'novel-reader__content-image',
              }}
            />
          </div>

          <div className="novel-reader__chapter-end" aria-hidden="true">✦</div>

          <nav className="novel-reader__chapter-nav" aria-label="Chapter navigation">
            <button
              type="button"
              onClick={() => onSelectChapter(previousChapterIndex)}
              disabled={previousChapterIndex === undefined}
            >
              <ArrowLeftIcon />
              <span>
                <small>Previous</small>
                <strong>{novel.chapters[previousChapterIndex]?.title || 'Beginning'}</strong>
              </span>
            </button>
            <button
              type="button"
              className="novel-reader__chapter-nav-next"
              onClick={() => isLastPublishedChapter
                ? onFinish()
                : onSelectChapter(nextChapterIndex)}
            >
              <span>
                <small>{isLastPublishedChapter ? 'Complete' : 'Next'}</small>
                <strong>
                  {isLastPublishedChapter
                    ? 'Finish Novel'
                    : novel.chapters[nextChapterIndex]?.title}
                </strong>
              </span>
              <ArrowRightIcon />
            </button>
          </nav>
        </article>

        <RelatedNovels novel={novel} novels={novels} onSelectNovel={onSelectNovel} />
      </div>

      <button
        type="button"
        className="novel-reader__contents-button"
        onClick={onSidebarOpen}
        aria-label="Open chapter navigation"
      >
        <ListIcon /> Contents
      </button>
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

function NovelExperience({ novel, novels, onClose, onSelectNovel }) {
  const reduced = useReducedMotion()
  const dialogRef = useRef(null)
  const scrollRef = useRef(null)
  const closeRef = useRef(null)
  const [view, setView] = useState('details')
  const [detailsTab, setDetailsTab] = useState('overview')
  const [activeChapter, setActiveChapter] = useState(0)
  const [fontStep, setFontStep] = useState('medium')
  /* Open in the site's current mode: a dark site opens the pop-up dark. */
  const [theme, setTheme] = useState(() => (getActiveReaderTheme() === 'dark' ? 'dark' : 'paper'))
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [progress, setProgress] = useState(0)
  const [toast, setToast] = useState('')

  const scrollToTop = useCallback(() => {
    dialogRef.current?.querySelector('.novel-modal__scroll, .novel-reader__scroll')?.scrollTo({
      top: 0,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [reduced])

  const openChapter = (index) => {
    if (novel.chapters[index]?.status === 'upcoming') return
    setActiveChapter(index)
    setView('reader')
    setSidebarOpen(false)
    setProgress(0)
    requestAnimationFrame(scrollToTop)
  }

  const handleStartReading = () => {
    const firstPublished = novel.chapters.findIndex((chapter) => chapter.status !== 'upcoming')
    if (firstPublished < 0) return
    openChapter(firstPublished)
  }

  const handleBackToDetails = useCallback(() => {
    setView('details')
    setSidebarOpen(false)
    requestAnimationFrame(scrollToTop)
  }, [scrollToTop])

  const handleFinish = () => {
    setDetailsTab('chapters')
    handleBackToDetails()
  }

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
        if (view === 'reader' && sidebarOpen) setSidebarOpen(false)
        else if (view === 'reader') handleBackToDetails()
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
  }, [view, sidebarOpen, onClose, handleBackToDetails])

  useEffect(() => {
    if (view !== 'reader') return undefined
    const element = dialogRef.current?.querySelector('.novel-reader__scroll')
    if (!element) return undefined

    const updateProgress = () => {
      const maxScroll = element.scrollHeight - element.clientHeight
      const withinChapter = maxScroll > 0 ? Math.min(1, element.scrollTop / maxScroll) : 1
      const chapterProgress = (activeChapter + withinChapter) / novel.chapters.length * 100
      setProgress(Math.min(100, chapterProgress))
    }

    element.addEventListener('scroll', updateProgress, { passive: true })
    updateProgress()
    return () => element.removeEventListener('scroll', updateProgress)
  }, [view, activeChapter, novel.chapters.length])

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
      title: novel.title,
      text: novel.description,
      url: window.location.href,
    }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(`${novel.title} — ${window.location.href}`)
        setToast('Link copied')
      }
    } catch {
      // Native share dismissal does not require an error message.
    }
  }

  const currentTheme = THEMES.find((item) => item.id === theme)

  return (
    <div
      className="novel-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        className={`novel-modal novel-modal--theme-${theme} novel-modal--${view}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="novel-modal-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        initial={{ opacity: 0, y: reduced ? 0 : 22, scale: reduced ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduced ? 0 : 12, scale: reduced ? 1 : 0.985 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <header className="novel-modal__toolbar">
          <div className="novel-modal__toolbar-left">
            {view === 'reader' ? (
              <button type="button" className="novel-modal__back" onClick={handleBackToDetails}>
                <ArrowLeftIcon /> <span>Novel details</span>
              </button>
            ) : (
              <span className="novel-modal__toolbar-label"><BookIcon /> Novel Library</span>
            )}
            <span className="novel-modal__toolbar-title">{novel.title}</span>
          </div>

          <div className="novel-modal__toolbar-right">
            {view === 'reader' && (
              <>
                <div className="novel-modal__font-controls" role="group" aria-label="Text size">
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
                  className="novel-modal__toolbar-button"
                  onClick={cycleTheme}
                  aria-label={`Reading theme: ${currentTheme.label}. Change theme`}
                  title={`Theme: ${currentTheme.label}`}
                >
                  <span className={`novel-modal__theme-dot is-${theme}`} aria-hidden="true" />
                </button>
                <button type="button" className="novel-modal__toolbar-button" onClick={handleShare} aria-label="Share novel" title="Share novel">
                  <ShareIcon />
                </button>
              </>
            )}
            <button
              type="button"
              className="novel-modal__close"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close novel"
            >
              <CloseIcon />
            </button>
          </div>

          {view === 'reader' && (
            <div
              className="novel-modal__progress"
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
            novel={novel}
            novels={novels}
            tab={detailsTab}
            onTabChange={setDetailsTab}
            onStartReading={handleStartReading}
            onSelectChapter={openChapter}
            onSelectNovel={onSelectNovel}
          />
        ) : (
          <ReaderView
            novel={novel}
            novels={novels}
            activeChapter={activeChapter}
            fontStep={fontStep}
            theme={theme}
            sidebarOpen={sidebarOpen}
            progress={progress}
            scrollRef={scrollRef}
            onSelectChapter={openChapter}
            onSidebarOpen={() => setSidebarOpen(true)}
            onSidebarClose={() => setSidebarOpen(false)}
            onSelectNovel={onSelectNovel}
            onFinish={handleFinish}
          />
        )}

        {toast && <div className="novel-modal__toast" role="status">{toast}</div>}
      </motion.div>
    </div>
  )
}

export default function NovelModal({ novel, novels = [], onClose, onSelectNovel }) {
  return (
    <AnimatePresence>
      {novel && (
        <motion.div
          key="novel-modal-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ position: 'fixed', inset: 0, zIndex: 620 }}
        >
          <NovelExperience
            key={novel.id}
            novel={novel}
            novels={novels}
            onClose={onClose}
            onSelectNovel={onSelectNovel}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
