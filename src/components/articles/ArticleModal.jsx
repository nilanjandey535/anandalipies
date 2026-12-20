import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { getActiveReaderTheme } from '../../hooks/useReaderTheme'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import { openRelatedItem, useRelatedSuggestions } from '../../hooks/useRelatedSuggestions'
import ArticleCover from './ArticleCover'
import { getRelatedArticles } from './articlesData'
import ReviewsSection from '../ReviewsSection'
import RichBlocks from '../content/RichContent'
import PublicationToc from '../publication/PublicationToc'
import './ArticleModal.css'
import './ArticleReader.css'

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

function JournalIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <line x1="9" y1="7" x2="16" y2="7" />
      <line x1="9" y1="11" x2="16" y2="11" />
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

function FormatBadge({ format }) {
  return <span className={`article-details__format is-${format.toLowerCase()}`}>{format}</span>
}

function Rating({ value, count }) {
  if (!value) {
    return <span className="article-details__not-rated">Not yet rated</span>
  }

  return (
    <span
      className="article-details__rating"
      aria-label={`${value} out of 5${count === undefined ? '' : ` from ${count} ratings`}`}
    >
      <span className="article-details__stars" aria-hidden="true">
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

/* Contents tab — the shared, cursor-paginated Table of Contents so the pop-up
   shows the same latest-release notice and time-stamped section grid as the
   publication page. Section numbers map back to the loaded reader indexes. */
function SectionSelection({ article, onSelectSection }) {
  const sections = article.sections || []

  return (
    <PublicationToc
      slug={article.slug}
      type="article"
      total={sections.length}
      title={article.title}
      publishedAt={article.publishedAt}
      onOpenChapter={(number) => {
        const index = sections.findIndex((section) => section.number === number)
        onSelectSection(index >= 0 ? index : 0)
      }}
    />
  )
}

function RelatedArticles({ article, articles, onSelectArticle }) {
  const related = useRelatedSuggestions(getRelatedArticles(article, 5, articles), article.id, 5)
  if (related.length === 0) return null

  return (
    <section className="article-details__related" aria-labelledby="related-articles-heading">
      <header>
        <h3 id="related-articles-heading">You May Also Like</h3>
      </header>
      <div className="article-details__related-grid">
        {related.map((item) => (
          <button
            type="button"
            className="article-details__related-card"
            key={item.id}
            onClick={() => openRelatedItem(item, article.type ?? 'article', onSelectArticle)}
            aria-label={`Read article: ${item.title}`}
          >
            <ArticleCover article={item} className="article-details__related-cover" />
            <span className="article-details__related-body">
              <strong className="article-details__related-title">{item.title}</strong>
              <Rating value={Number(item.rating ?? item.averageRating) || undefined} />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function DetailsView({ article, articles, tab, onTabChange, onStartReading, onSelectSection, onSelectArticle }) {
  return (
    <div className="article-modal__scroll" data-details-scroll>
      <div className="article-details__hero">
        <div className="article-details__cover-wrap">
          <ArticleCover article={article} className="article-details__cover" loading="eager" />
        </div>

        <div className="article-details__identity">
          <span className="article-details__eyebrow">Article Collection</span>
          <div className="article-details__badges">
            <span className="article-details__category">{article.category}</span>
            <span>{article.language}</span>
            <FormatBadge format={article.format} />
          </div>

          <h2 id="article-modal-title" className="article-details__title">{article.title}</h2>
          {article.titleBn && <p className="article-details__title-bn" lang="bn">{article.titleBn}</p>}
          <p className="article-details__author">Written by {article.author || 'Ananda Manna'}</p>
          <p className="article-details__summary">{article.description}</p>
          {article.descriptionBn && (
            <p className="article-details__summary-bn" lang="bn">{article.descriptionBn}</p>
          )}

          <div className="article-details__facts">
            <span><strong>{article.sections.length}</strong> Sections</span>
            <span><strong>{article.readMinutes}</strong> min read</span>
            <span><strong>{article.wordCount.toLocaleString()}</strong> words</span>
            <span><strong>{article.year}</strong> Published</span>
            <Rating value={article.rating} count={article.ratingCount} />
          </div>

          <div className="article-details__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={onStartReading}
            >
              <JournalIcon />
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

      <div className="article-details__divider" aria-hidden="true">
        <span />
        <i>✦</i>
        <span />
      </div>

      <div className="article-details__tabs" role="tablist" aria-label="Article information">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'contents', label: 'Contents' },
          { id: 'reviews', label: 'Reviews' },
        ].map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            id={`article-tab-${item.id}`}
            aria-controls={`article-panel-${item.id}`}
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : ''}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
            {item.id === 'reviews' && article.rating > 0 && <span>{article.reviews.length}</span>}
          </button>
        ))}
      </div>

      <div
        className="article-details__panel"
        role="tabpanel"
        id={`article-panel-${tab}`}
        aria-labelledby={`article-tab-${tab}`}
      >
        {tab === 'overview' && (
          <div className="article-details__overview">
            <section className="article-details__synopsis">
              <h3>About This Article</h3>
              <p>{article.description}</p>
              <p lang="bn">{article.descriptionBn}</p>
            </section>

            <section className="article-details__keyideas">
              <h3>Key Ideas</h3>
              <div className="article-details__keyidea-grid">
                {article.keyIdeas.map((idea) => (
                  <article key={idea.name} className="article-details__keyidea">
                    <span className="article-details__keyidea-avatar" aria-hidden="true">
                      {idea.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}
                    </span>
                    <div>
                      <h4>{idea.name}</h4>
                      {idea.nameBn && <p lang="bn">{idea.nameBn}</p>}
                      <span>{idea.role}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'contents' && (
          <SectionSelection article={article} onSelectSection={onSelectSection} />
        )}

        {tab === 'reviews' && <ReviewsSection publication={article} />}
      </div>

      <RelatedArticles article={article} articles={articles} onSelectArticle={onSelectArticle} />
    </div>
  )
}

function ReaderSidebar({ article, activeSection, open, onClose, onSelectSection, progress }) {
  return (
    <>
      <button
        type="button"
        className={`article-reader__sidebar-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-label="Close section navigation"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`article-reader__sidebar${open ? ' is-open' : ''}`} aria-label="Article contents">
        <header className="article-reader__sidebar-header">
          <div>
            <span>Contents</span>
            <strong>{article.title}</strong>
          </div>
          <button type="button" onClick={onClose} aria-label="Close section navigation">
            <CloseIcon />
          </button>
        </header>

        <div className="article-reader__sidebar-scroll">
          <section className="article-reader__sections">
            <h3>In This Article</h3>
            <p>Sections</p>
            <ol>
              {article.sections.map((section, index) => (
                <li key={section.number}>
                  <button
                    type="button"
                    className={activeSection === index ? 'active' : ''}
                    onClick={() => onSelectSection(index)}
                    aria-current={activeSection === index ? 'true' : undefined}
                  >
                    <span>{String(section.number).padStart(2, '0')}</span>
                    <span>
                      <strong>{section.title}</strong>
                      <small lang="bn">{section.titleBn}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="article-reader__sidebar-progress">
          <span>Reading progress</span>
          <strong>{Math.round(progress)}%</strong>
          <div><span style={{ width: `${progress}%` }} /></div>
        </div>
      </aside>
    </>
  )
}

function ReaderView({
  article,
  articles,
  activeSection,
  fontStep,
  theme,
  sidebarOpen,
  progress,
  scrollRef,
  onSelectSection,
  onSidebarOpen,
  onSidebarClose,
  onSelectArticle,
  onFinish,
}) {
  const section = article.sections[activeSection]
  const previousSectionIndex = activeSection - 1
  const nextSectionIndex = activeSection + 1
  const isLastSection = nextSectionIndex >= article.sections.length

  return (
    <div className={`article-reader article-reader--theme-${theme}`}>
      <ReaderSidebar
        article={article}
        activeSection={activeSection}
        open={sidebarOpen}
        onClose={onSidebarClose}
        onSelectSection={onSelectSection}
        progress={progress}
      />

      <div className="article-reader__scroll" ref={scrollRef}>
        <article className="article-reader__article" aria-label="Article section">
          <header className="article-reader__section-header">
            <span>
              {article.category} · Section {section.number} of {article.sections.length}
            </span>
            <h2 id="article-modal-title">{section.title}</h2>
            <p lang="bn">{section.titleBn}</p>
          </header>

          <div className="article-reader__ornament" aria-hidden="true">
            <span /> <b>✦</b> <span />
          </div>

          <div className={`article-reader__prose article-reader__prose--${fontStep}`}>
            <RichBlocks
              blocks={
                Array.isArray(section.blocks) && section.blocks.length
                  ? section.blocks
                  : (section.paragraphs || []).map((text) => ({ type: 'paragraph', text }))
              }
              classNames={{
                heading: 'article-reader__content-heading',
                blockquote: 'article-reader__content-quote',
                image: 'article-reader__content-image',
              }}
            />
          </div>

          <div className="article-reader__section-end" aria-hidden="true">✦</div>

          <nav className="article-reader__section-nav" aria-label="Section navigation">
            <button
              type="button"
              onClick={() => onSelectSection(previousSectionIndex)}
              disabled={previousSectionIndex < 0}
            >
              <ArrowLeftIcon />
              <span>
                <small>Previous</small>
                <strong>{article.sections[previousSectionIndex]?.title || 'Beginning'}</strong>
              </span>
            </button>
            <button
              type="button"
              className="article-reader__section-nav-next"
              onClick={() => isLastSection ? onFinish() : onSelectSection(nextSectionIndex)}
            >
              <span>
                <small>{isLastSection ? 'Complete' : 'Next'}</small>
                <strong>
                  {isLastSection
                    ? 'Finish Article'
                    : article.sections[nextSectionIndex]?.title}
                </strong>
              </span>
              <ArrowRightIcon />
            </button>
          </nav>
        </article>

        <RelatedArticles article={article} articles={articles} onSelectArticle={onSelectArticle} />
      </div>

      <button
        type="button"
        className="article-reader__contents-button"
        onClick={onSidebarOpen}
        aria-label="Open section navigation"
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

function ArticleExperience({ article, articles, onClose, onSelectArticle }) {
  const reduced = useReducedMotion()
  const dialogRef = useRef(null)
  const scrollRef = useRef(null)
  const closeRef = useRef(null)
  const [view, setView] = useState('details')
  const [detailsTab, setDetailsTab] = useState('overview')
  const [activeSection, setActiveSection] = useState(0)
  const [fontStep, setFontStep] = useState('medium')
  /* Open in the site's current mode: a dark site opens the pop-up dark. */
  const [theme, setTheme] = useState(() => (getActiveReaderTheme() === 'dark' ? 'dark' : 'paper'))
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [progress, setProgress] = useState(0)
  const [toast, setToast] = useState('')

  const scrollToTop = useCallback(() => {
    dialogRef.current?.querySelector('.article-modal__scroll, .article-reader__scroll')?.scrollTo({
      top: 0,
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [reduced])

  const openSection = (index) => {
    setActiveSection(index)
    setView('reader')
    setSidebarOpen(false)
    setProgress(0)
    requestAnimationFrame(scrollToTop)
  }

  const handleStartReading = () => {
    if (article.sections.length === 0) return
    openSection(0)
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
    const element = dialogRef.current?.querySelector('.article-reader__scroll')
    if (!element) return undefined

    const updateProgress = () => {
      const maxScroll = element.scrollHeight - element.clientHeight
      const withinSection = maxScroll > 0 ? Math.min(1, element.scrollTop / maxScroll) : 1
      const sectionProgress = (activeSection + withinSection) / article.sections.length * 100
      setProgress(Math.min(100, sectionProgress))
    }

    element.addEventListener('scroll', updateProgress, { passive: true })
    updateProgress()
    return () => element.removeEventListener('scroll', updateProgress)
  }, [view, activeSection, article.sections.length])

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
      title: article.title,
      text: article.description,
      url: window.location.href,
    }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(`${article.title} — ${window.location.href}`)
        setToast('Link copied')
      }
    } catch {
      // Native share dismissal does not require an error message.
    }
  }

  const currentTheme = THEMES.find((item) => item.id === theme)

  return (
    <div
      className="article-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        className={`article-modal article-modal--theme-${theme} article-modal--${view}`}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="article-modal-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        initial={{ opacity: 0, y: reduced ? 0 : 22, scale: reduced ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduced ? 0 : 12, scale: reduced ? 1 : 0.985 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      >
        <header className="article-modal__toolbar">
          <div className="article-modal__toolbar-left">
            {view === 'reader' ? (
              <button type="button" className="article-modal__back" onClick={handleBackToDetails}>
                <ArrowLeftIcon /> <span>Article details</span>
              </button>
            ) : (
              <span className="article-modal__toolbar-label"><JournalIcon /> Article Library</span>
            )}
            <span className="article-modal__toolbar-title">{article.title}</span>
          </div>

          <div className="article-modal__toolbar-right">
            {view === 'reader' && (
              <>
                <div className="article-modal__font-controls" role="group" aria-label="Text size">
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
                  className="article-modal__toolbar-button"
                  onClick={cycleTheme}
                  aria-label={`Reading theme: ${currentTheme.label}. Change theme`}
                  title={`Theme: ${currentTheme.label}`}
                >
                  <span className={`article-modal__theme-dot is-${theme}`} aria-hidden="true" />
                </button>
                <button type="button" className="article-modal__toolbar-button" onClick={handleShare} aria-label="Share article" title="Share article">
                  <ShareIcon />
                </button>
              </>
            )}
            <button
              type="button"
              className="article-modal__close"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close article"
            >
              <CloseIcon />
            </button>
          </div>

          {view === 'reader' && (
            <div
              className="article-modal__progress"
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
            article={article}
            articles={articles}
            tab={detailsTab}
            onTabChange={setDetailsTab}
            onStartReading={handleStartReading}
            onSelectSection={openSection}
            onSelectArticle={onSelectArticle}
          />
        ) : (
          <ReaderView
            article={article}
            articles={articles}
            activeSection={activeSection}
            fontStep={fontStep}
            theme={theme}
            sidebarOpen={sidebarOpen}
            progress={progress}
            scrollRef={scrollRef}
            onSelectSection={openSection}
            onSidebarOpen={() => setSidebarOpen(true)}
            onSidebarClose={() => setSidebarOpen(false)}
            onSelectArticle={onSelectArticle}
            onFinish={handleFinish}
          />
        )}

        {toast && <div className="article-modal__toast" role="status">{toast}</div>}
      </motion.div>
    </div>
  )
}

export default function ArticleModal({ article, articles = [], onClose, onSelectArticle }) {
  return (
    <AnimatePresence>
      {article && (
        <motion.div
          key="article-modal-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          style={{ position: 'fixed', inset: 0, zIndex: 620 }}
        >
          <ArticleExperience
            key={article.id}
            article={article}
            articles={articles}
            onClose={onClose}
            onSelectArticle={onSelectArticle}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
