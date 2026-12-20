import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { getActiveReaderTheme } from '../../hooks/useReaderTheme'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import { openRelatedItem, useRelatedSuggestions } from '../../hooks/useRelatedSuggestions'
import StoryCover from './StoryCover'
import {
  calculateWordCount,
  getRelatedStories,
  getStoryType,
  getStoryTypeLabel,
} from './storiesData'
import ReviewsSection from '../ReviewsSection'
import RichBlocks from '../content/RichContent'
import PublicationToc from '../publication/PublicationToc'
import './StoryModal.css'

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

function chapterBlocks(chapter) {
  if (Array.isArray(chapter.blocks) && chapter.blocks.length) return chapter.blocks
  if (Array.isArray(chapter.content)) return chapter.content
  return (chapter.paragraphs || []).map((text) => ({ type: 'paragraph', text }))
}

function storyGenre(story) {
  return (story.genres && story.genres.length > 0) ? story.genres.join(', ') : story.genre
}

/* Stories carry no top-level rating — fall back to the average of
   the reader reviews, or undefined when the story is unrated. */
function storyRating(story) {
  if (typeof story.rating === 'number' && story.rating > 0) return story.rating
  const reviews = story.reviews || []
  if (reviews.length === 0) return undefined
  const total = reviews.reduce((sum, review) => sum + (review.rating || 0), 0)
  return total / reviews.length
}

function Rating({ value, count }) {
  if (!value) {
    return <span className="story-details__not-rated">Not yet rated</span>
  }

  return (
    <span
      className="story-details__rating"
      aria-label={`${value} out of 5${count === undefined ? '' : ` from ${count} ratings`}`}
    >
      <span className="story-details__stars" aria-hidden="true">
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

/* Contents tab — the shared, cursor-paginated Table of Contents. A story is a
   single unit, so the list shows the story itself with its published time. */
function ChapterSelection({ story, onSelectChapter }) {
  const chapters = story.chapters || []

  return (
    <PublicationToc
      slug={story.slug}
      type="story"
      total={chapters.length}
      title={story.title}
      publishedAt={story.publishedAt}
      onOpenChapter={(number) => {
        const index = chapters.findIndex((chapter) => chapter.number === number)
        onSelectChapter(index >= 0 ? index : 0)
      }}
    />
  )
}

function RelatedStories({ story, allStories, onSelectStory }) {
  const related = useRelatedSuggestions(getRelatedStories(story, allStories, 5), story.id, 5)
  if (related.length === 0) return null

  return (
    <section className="story-details__related" aria-labelledby="related-stories-heading">
      <header>
        <h3 id="related-stories-heading">You May Also Like</h3>
      </header>
      <div className="story-details__related-grid">
        {related.map((item) => (
          <button
            type="button"
            className="story-details__related-card"
            key={item.id}
            onClick={() => openRelatedItem(item, story.type ?? 'story', onSelectStory)}
            aria-label={`Explore story: ${item.title}`}
          >
            <StoryCover story={item} className="story-details__related-cover" />
            <span className="story-details__related-body">
              <strong className="story-details__related-title">{item.title}</strong>
              <Rating value={Number(storyRating(item) ?? item.averageRating) || undefined} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function DetailsView({ story, allStories, tab, onTabChange, onStartReading, onSelectChapter, onSelectStory }) {
  const chapters = story.chapters || []
  const characters = story.characters || []
  const reviews = story.reviews || []
  const wordCount = calculateWordCount(story)
  const rating = storyRating(story)

  return (
    <div className="story-modal__scroll" data-details-scroll>
      <div className="story-details__hero">
        <div className="story-details__cover-wrap">
          <StoryCover story={story} className="story-details__cover" loading="eager" />
        </div>

        <div className="story-details__identity">
          <span className="story-details__eyebrow">Story Collection</span>
          <div className="story-details__badges">
            <span className="story-details__genre">{storyGenre(story)}</span>
            <span>{story.language}</span>
            <span className="story-details__status">{getStoryTypeLabel(story)}</span>
          </div>

          <h2 id="story-modal-title" className="story-details__title">{story.title}</h2>
          {story.titleBn ? (
            <p className="story-details__title-bn" lang="bn">{story.titleBn}</p>
          ) : (
            story.titleEn && <p className="story-details__title-bn" lang="en">{story.titleEn}</p>
          )}
          <p className="story-details__author">Written by {story.author}</p>
          <p className="story-details__summary">{story.description}</p>
          {story.descriptionBn && <p className="story-details__summary-bn" lang="bn">{story.descriptionBn}</p>}

          <div className="story-details__facts">
            <span><strong>{chapters.length}</strong> Chapters</span>
            <span><strong>{wordCount.toLocaleString()}</strong> Words</span>
            <span><strong>{story.year}</strong> Published</span>
            <Rating value={rating} />
          </div>

          <div className="story-details__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={onStartReading}
            >
              <BookIcon />
              Start Reading
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => onTabChange('contents')}
            >
              View Contents
            </button>
          </div>
        </div>
      </div>

      <div className="story-details__divider" aria-hidden="true">
        <span />
        <i>✦</i>
        <span />
      </div>

      <div className="story-details__tabs" role="tablist" aria-label="Story information">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'contents', label: 'Contents' },
          { id: 'reviews', label: 'Reviews' },
        ].map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            id={`story-tab-${item.id}`}
            aria-controls={`story-panel-${item.id}`}
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
            {item.id === 'reviews' && rating > 0 && <span>{reviews.length}</span>}
          </button>
        ))}
      </div>

      <div
        className="story-details__panel"
        role="tabpanel"
        id={`story-panel-${tab}`}
        aria-labelledby={`story-tab-${tab}`}
      >
        {tab === 'overview' && (
          <div className="story-details__overview">
            <section className="story-details__synopsis">
              <h3>About This Story</h3>
              <p>{story.description}</p>
              <p lang="bn">{story.descriptionBn}</p>
            </section>

            <section className="story-details__characters">
              <h3>Characters</h3>
              <div className="story-details__character-grid">
                {characters.map((character) => (
                  <article key={character.name} className="story-details__character">
                    <span className="story-details__character-avatar" aria-hidden="true">
                      {character.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}
                    </span>
                    <div>
                      <h4>{character.name}</h4>
                      {character.nameBn && <p lang="bn">{character.nameBn}</p>}
                      <span>{character.role}</span>
                      {character.description && (
                        <p className="story-details__character-desc">{character.description}</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'contents' && (
          <ChapterSelection story={story} onSelectChapter={onSelectChapter} />
        )}

        {tab === 'reviews' && <ReviewsSection publication={story} />}
      </div>

      <RelatedStories story={story} allStories={allStories} onSelectStory={onSelectStory} />
    </div>
  )
}

function ReaderSidebar({ story, activeChapter, open, onClose, onSelectChapter, progress }) {
  const chapters = story.chapters || []

  return (
    <>
      <button
        type="button"
        className={`story-reader__sidebar-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-label="Close chapter navigation"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`story-reader__sidebar${open ? ' is-open' : ''}`} aria-label="Story contents">
        <header className="story-reader__sidebar-header">
          <div>
            <span>Contents</span>
            <strong>{story.title}</strong>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chapter navigation">
            <CloseIcon />
          </button>
        </header>

        <div className="story-reader__sidebar-scroll">
          <section className="story-reader__sections">
            <h3>In This Story</h3>
            <p>Chapters</p>
            <ol>
              {chapters.map((chapter, index) => {
                const upcoming = chapter.status === 'upcoming'
                return (
                  <li key={index}>
                    <button
                      type="button"
                      className={activeChapter === index ? 'active' : ''}
                      onClick={() => onSelectChapter(index)}
                      disabled={upcoming}
                      aria-current={activeChapter === index ? 'true' : undefined}
                    >
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <span>
                        <strong>{chapter.title}</strong>
                        <small lang="bn">{chapter.titleBn || chapter.titleEn}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        </div>

        <div className="story-reader__sidebar-progress">
          <span>Reading progress</span>
          <strong>{Math.round(progress)}%</strong>
          <div><span style={{ width: `${progress}%` }} /></div>
        </div>
      </aside>
    </>
  )
}

function ReaderView({
  story,
  allStories,
  activeChapter,
  fontStep,
  theme,
  sidebarOpen,
  progress,
  scrollRef,
  onSelectChapter,
  onSidebarOpen,
  onSidebarClose,
  onSelectStory,
  onFinish,
}) {
  const chapters = story.chapters || []
  const chapter = chapters[activeChapter]
  const serialized = getStoryType(story) === 'serialized'
  const publishedIndexes = chapters
    .map((item, index) => (item.status === 'upcoming' ? -1 : index))
    .filter((index) => index >= 0)
  const publishedPosition = publishedIndexes.indexOf(activeChapter)
  const previousChapterIndex = publishedIndexes[publishedPosition - 1]
  const nextChapterIndex = publishedIndexes[publishedPosition + 1]
  const isLastPublishedChapter = nextChapterIndex === undefined

  return (
    <div className={`story-reader story-reader--theme-${theme}`}>
      <ReaderSidebar
        story={story}
        activeChapter={activeChapter}
        open={sidebarOpen}
        onClose={onSidebarClose}
        onSelectChapter={onSelectChapter}
        progress={progress}
      />

      <div className="story-reader__scroll" ref={scrollRef}>
        <article className="story-reader__article" aria-label="Story chapter">
          <header className="story-reader__chapter-header">
            <span>
              {getStoryTypeLabel(story)} · {serialized ? 'Episode' : 'Chapter'} {String(activeChapter + 1).padStart(2, '0')}
            </span>
            <h2 id="story-modal-title">{chapter.title}</h2>
            <p lang="bn">{chapter.titleBn || chapter.titleEn}</p>
          </header>

          <div className="story-reader__ornament" aria-hidden="true">
            <span /> <b>✦</b> <span />
          </div>

          <div className={`story-reader__prose story-reader__prose--${fontStep}`}>
            <RichBlocks
              blocks={chapterBlocks(chapter)}
              classNames={{
                heading: 'story-reader__content-heading',
                blockquote: 'story-reader__content-quote',
                image: 'story-reader__content-image',
              }}
            />
          </div>

          <div className="story-reader__chapter-end" aria-hidden="true">✦</div>

          <nav className="story-reader__chapter-nav" aria-label="Chapter navigation">
            <button
              type="button"
              onClick={() => onSelectChapter(previousChapterIndex)}
              disabled={previousChapterIndex === undefined}
            >
              <ArrowLeftIcon />
              <span>
                <small>Previous</small>
                <strong>{chapters[previousChapterIndex]?.title || 'Beginning'}</strong>
              </span>
            </button>
            <button
              type="button"
              className="story-reader__chapter-nav-next"
              onClick={() => isLastPublishedChapter
                ? onFinish()
                : onSelectChapter(nextChapterIndex)}
            >
              <span>
                <small>{isLastPublishedChapter ? 'Complete' : 'Next'}</small>
                <strong>
                  {isLastPublishedChapter
                    ? 'Finish Story'
                    : chapters[nextChapterIndex]?.title}
                </strong>
              </span>
              <ArrowRightIcon />
            </button>
          </nav>
        </article>

        <RelatedStories story={story} allStories={allStories} onSelectStory={onSelectStory} />
      </div>

      <button
        type="button"
        className="story-reader__contents-button"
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

function StoryExperience({ story, onClose, stories, onSelectStory }) {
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

  const chapters = story.chapters || []

  const scrollToTop = useCallback(() => {
    dialogRef.current?.querySelector('.story-modal__scroll, .story-reader__scroll')?.scrollTo({
      top: 0,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [reduced])

  const openChapter = (index) => {
    if (chapters[index]?.status === 'upcoming') return
    setActiveChapter(index)
    setView('reader')
    setSidebarOpen(false)
    setProgress(0)
    requestAnimationFrame(scrollToTop)
  }

  const handleStartReading = () => {
    const firstPublished = chapters.findIndex((chapter) => chapter.status !== 'upcoming')
    if (firstPublished < 0) return
    openChapter(firstPublished)
  }

  const handleBackToDetails = useCallback(() => {
    setView('details')
    setSidebarOpen(false)
    requestAnimationFrame(scrollToTop)
  }, [scrollToTop])

  const handleFinish = () => {
    setDetailsTab('contents')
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
    const element = dialogRef.current?.querySelector('.story-reader__scroll')
    if (!element) return undefined

    const updateProgress = () => {
      const maxScroll = element.scrollHeight - element.clientHeight
      const withinChapter = maxScroll > 0 ? Math.min(1, element.scrollTop / maxScroll) : 1
      const chapterProgress = (activeChapter + withinChapter) / chapters.length * 100
      setProgress(Math.min(100, chapterProgress))
    }

    element.addEventListener('scroll', updateProgress, { passive: true })
    updateProgress()
    return () => element.removeEventListener('scroll', updateProgress)
  }, [view, activeChapter, chapters.length])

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
      title: story.title,
      text: story.description,
      url: window.location.href,
    }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(`${story.title} — ${window.location.href}`)
        setToast('Link copied')
      }
    } catch {
      // Native share dismissal does not require an error message.
    }
  }

  const currentTheme = THEMES.find((item) => item.id === theme)

  return (
    <div
      className="story-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        className={`story-modal story-modal--theme-${theme} story-modal--${view}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-modal-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        initial={{ opacity: 0, y: reduced ? 0 : 22, scale: reduced ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduced ? 0 : 12, scale: reduced ? 1 : 0.985 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <header className="story-modal__toolbar">
          <div className="story-modal__toolbar-left">
            {view === 'reader' ? (
              <button type="button" className="story-modal__back" onClick={handleBackToDetails}>
                <ArrowLeftIcon /> <span>Story details</span>
              </button>
            ) : (
              <span className="story-modal__toolbar-label"><BookIcon /> Story Library</span>
            )}
            <span className="story-modal__toolbar-title">{story.title}</span>
          </div>

          <div className="story-modal__toolbar-right">
            {view === 'reader' && (
              <>
                <div className="story-modal__font-controls" role="group" aria-label="Text size">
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
                  className="story-modal__toolbar-button"
                  onClick={cycleTheme}
                  aria-label={`Reading theme: ${currentTheme.label}. Change theme`}
                  title={`Theme: ${currentTheme.label}`}
                >
                  <span className={`story-modal__theme-dot is-${theme}`} aria-hidden="true" />
                </button>
                <button type="button" className="story-modal__toolbar-button" onClick={handleShare} aria-label="Share story" title="Share story">
                  <ShareIcon />
                </button>
              </>
            )}
            <button
              type="button"
              className="story-modal__close"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close story"
            >
              <CloseIcon />
            </button>
          </div>

          {view === 'reader' && (
            <div
              className="story-modal__progress"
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
            story={story}
            allStories={stories}
            tab={detailsTab}
            onTabChange={setDetailsTab}
            onStartReading={handleStartReading}
            onSelectChapter={openChapter}
            onSelectStory={onSelectStory}
          />
        ) : (
          <ReaderView
            story={story}
            allStories={stories}
            activeChapter={activeChapter}
            fontStep={fontStep}
            theme={theme}
            sidebarOpen={sidebarOpen}
            progress={progress}
            scrollRef={scrollRef}
            onSelectChapter={openChapter}
            onSidebarOpen={() => setSidebarOpen(true)}
            onSidebarClose={() => setSidebarOpen(false)}
            onSelectStory={onSelectStory}
            onFinish={handleFinish}
          />
        )}

        {toast && <div className="story-modal__toast" role="status">{toast}</div>}
      </motion.div>
    </div>
  )
}

export default function StoryModal({ story, onClose, stories, onSelectStory }) {
  return (
    <AnimatePresence>
      {story && (
        <motion.div
          key="story-modal-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ position: 'fixed', inset: 0, zIndex: 620 }}
        >
          <StoryExperience
            key={story.id}
            story={story}
            onClose={onClose}
            stories={stories}
            onSelectStory={onSelectStory}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
