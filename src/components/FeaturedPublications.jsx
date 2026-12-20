import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useFeaturedPublications, PUBLICATIONS_LOAD_ERROR } from '../hooks/useFeaturedPublications'
import { useReducedMotion } from '../hooks/useReducedMotion'
import BookModal from './poetry/BookModal'
import StoryModal from './stories/StoryModal'
import NovelModal from './novels/NovelModal'
import ArticleModal from './articles/ArticleModal'
import OpeningOverlay from './shared/OpeningOverlay'
import './FeaturedPublications.css'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/* ---- Full listing page each group's "Read more" link opens ---- */
const CATEGORY_ROUTE = {
  poem: '#poetry',
  story: '#stories',
  novel: '#novels',
  article: '#articles',
}

/* ---- Decorative feather / leaf SVG for the section ornament ---- */
function FeatherLeafOrnament() {
  return (
    <svg
      width="28" height="28" viewBox="0 0 28 28"
      fill="none" xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="publications__ornament-icon"
    >
      <path
        d="M14 3C14 3 20 7 18 14C16 21 10 24 6 25C7.5 22 9.5 19 11 16C12.5 13 15 11 18 10C15 11 12 14 11 17"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 17L8.5 25"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M18 10C19 8 21 7 22 8C21 10 19 11 18 10Z"
        fill="currentColor"
        opacity="0.3"
      />
    </svg>
  )
}

/* ---- Arrow icon for the "Read more" link ---- */
function ArrowIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

/* ---- Five stars filled in proportion to the approved average rating ---- */
function RatingStars({ value }) {
  const percent = Math.max(0, Math.min(100, (Number(value) / 5) * 100))
  return (
    <span className="pub-card__stars" role="img" aria-label={`Rated ${value} out of 5`}>
      <span className="pub-card__stars-track" aria-hidden="true">★★★★★</span>
      <span className="pub-card__stars-fill" style={{ width: `${percent}%` }} aria-hidden="true">★★★★★</span>
    </span>
  )
}

/* ---- One publication card. The whole card opens the publication pop-up. ---- */
function PublicationCard({ publication, variants, onOpen }) {
  return (
    <motion.button
      type="button"
      className="pub-card"
      variants={variants}
      onClick={() => onOpen(publication)}
    >
      <div className="pub-card__image-wrap">
        {publication.coverImage ? (
          <img
            src={publication.coverImage}
            alt=""
            className="pub-card__image"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="pub-card__image pub-card__image--fallback" aria-hidden="true">❦</span>
        )}
      </div>

      <div className="pub-card__body">
        <h4 className="pub-card__title">{publication.title}</h4>

        {/* Rendered even when empty: the section reserves two lines here so
            every card ends up exactly the same height. */}
        <p className="pub-card__excerpt">{publication.excerpt ?? ''}</p>

        <div className="pub-card__meta">
          {/* English date here, not the Bengali one. */}
          <time className="pub-card__date" dateTime={publication.date}>
            {publication.dateEn || publication.dateBn || ''}
          </time>

          {publication.ratingCount > 0 && (
            <span className="pub-card__rating">
              <RatingStars value={publication.averageRating} />
              <span className="pub-card__rating-value">{Number(publication.averageRating).toFixed(1)}</span>
            </span>
          )}
        </div>
      </div>
    </motion.button>
  )
}

/* ---- Loading skeleton for one type group ---- */
function GroupSkeleton() {
  return (
    <div className="pub-skeleton-group" aria-hidden="true">
      <div className="pub-skeleton__rule" />
      <div className="pub-skeleton__head" />
      {[0, 1].map((card) => (
        <div className="pub-skeleton" key={card}>
          <div className="pub-skeleton__image" />
          <div className="pub-skeleton__body">
            <div className="pub-skeleton__line pub-skeleton__line--medium" />
            <div className="pub-skeleton__line pub-skeleton__line--full" />
            <div className="pub-skeleton__line pub-skeleton__line--short" />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ================================================================
   MAIN COMPONENT
   ================================================================ */
export default function FeaturedPublications() {
  const { groups, loading, error } = useFeaturedPublications()
  const prefersReduced = useReducedMotion()

  /* Home cards carry only card-level data, while the pop-up needs the full
     library record (reader content + the related pool). So the first click on
     a type lazily fetches that type's library list and caches it here. */
  const [openItem, setOpenItem] = useState(null)
  const [libraryByType, setLibraryByType] = useState({})
  /* Revealed only when a click has to wait on the network, so the spinner
     never flashes for the instant (already-cached) opens. */
  const [openingVisible, setOpeningVisible] = useState(false)
  const openTimerRef = useRef(null)

  const stopOpeningSpinner = useCallback(() => {
    clearTimeout(openTimerRef.current)
    openTimerRef.current = null
    setOpeningVisible(false)
  }, [])

  const openPublication = useCallback(async (type, publication) => {
    const match = (list) =>
      list.find((item) => item.slug && item.slug === publication.slug) ||
      list.find((item) => item.id === publication.id)

    const cached = libraryByType[type]
    if (cached) {
      const found = match(cached)
      if (found) setOpenItem({ type, publication: found })
      return
    }

    if (!API_BASE) return

    // Show the "Opening…" veil only if this fetch is slow.
    clearTimeout(openTimerRef.current)
    openTimerRef.current = setTimeout(() => setOpeningVisible(true), 300)

    try {
      const res = await fetch(`${API_BASE}/api/publications/type/${type}`, {
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`API error: ${res.status}`)

      const data = await res.json()
      const list = data?.publications ?? []
      setLibraryByType((prev) => ({ ...prev, [type]: list }))

      const found = match(list)
      if (found) setOpenItem({ type, publication: found })
    } catch (err) {
      console.warn('[FeaturedPublications] failed to open publication:', err.message)
    } finally {
      stopOpeningSpinner()
    }
  }, [libraryByType, stopOpeningSpinner])

  // Drop any pending spinner timer when the component unmounts.
  useEffect(() => () => clearTimeout(openTimerRef.current), [])

  const closePublication = useCallback(() => setOpenItem(null), [])

  /* Related items inside the pop-up already come from the cached pool. */
  const selectRelated = useCallback((publication) => {
    setOpenItem((prev) => (prev ? { type: prev.type, publication } : prev))
  }, [])

  const activeType = openItem?.type ?? null

  /* Entrance choreography: groups stagger in, then the cards inside each
     group stagger a beat later. Distances collapse when the reader has asked
     the system to reduce motion. */
  const groupsVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: prefersReduced ? 0 : 0.1,
        delayChildren:  prefersReduced ? 0 : 0.08,
      },
    },
  }

  const groupVariants = {
    hidden: { opacity: 0, y: prefersReduced ? 0 : 26 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5,
        ease: [0.22, 1, 0.36, 1],
        staggerChildren: prefersReduced ? 0 : 0.07,
        delayChildren:  prefersReduced ? 0 : 0.06,
      },
    },
  }

  const ruleVariants = {
    hidden: { scaleX: 0 },
    visible: { scaleX: 1, transition: { duration: prefersReduced ? 0 : 0.55, ease: 'easeOut' } },
  }

  const cardsVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: prefersReduced ? 0 : 0.09 } },
  }

  const cardVariants = {
    hidden: { opacity: 0, y: prefersReduced ? 0 : 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, ease: 'easeOut' },
    },
  }

  const headerVariants = {
    hidden: { opacity: 0, y: prefersReduced ? 0 : 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: 'easeOut' },
    },
  }

  return (
    <>
    <section
      className="publications"
      id="publications"
      aria-labelledby="publications-heading"
    >
      <div className="container">

        {/* ---- Section header ---- */}
        <motion.header
          className="publications__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
        >
          <div className="publications__ornament" aria-hidden="true">
            <span className="publications__ornament-line publications__ornament-line--left" />
            <FeatherLeafOrnament />
            <span className="publications__ornament-line" />
          </div>
          <h2 id="publications-heading" className="publications__title">
            Featured Publications
          </h2>
          <p className="publications__subtitle">
            A collection of thoughts, stories and emotions.
          </p>
        </motion.header>

        {/* ---- Loading: shimmering skeleton groups ---- */}
        {loading && (
          <div
            className="publications__groups"
            role="status"
            aria-label="Loading featured publications…"
            aria-live="polite"
          >
            {[0, 1, 2, 3].map((group) => <GroupSkeleton key={group} />)}
          </div>
        )}

        {/* ---- Failed: a single plain notice instead of four broken cards ---- */}
        {!loading && error && (
          <div className="publications__state" role="alert">
            <p className="publications__state-text">{PUBLICATIONS_LOAD_ERROR}</p>
          </div>
        )}

        {/*
          ---- Loaded: one group per type ----
          Each group shows its best-rated / most recently updated publications
          and its own link to that type's full listing page.
        */}
        {!loading && !error && (
          <motion.div
            className="publications__groups"
            variants={groupsVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
          >
            {groups.map((group) => (
              <motion.div className="pub-group" key={group.type} variants={groupVariants}>

                <div className="pub-group__head">
                  <motion.span className="pub-group__rule" variants={ruleVariants} aria-hidden="true" />
                  <h3 className="pub-group__title">
                    <span className="pub-group__title-bn">{group.categoryBn || group.category}</span>
                    <span className="pub-group__title-en">{group.category}</span>
                  </h3>
                </div>

                {group.publications.length > 0 ? (
                  <motion.div className="pub-group__cards" variants={cardsVariants}>
                    {group.publications.map((publication) => (
                      <PublicationCard
                        key={publication.id}
                        publication={publication}
                        variants={cardVariants}
                        onOpen={(item) => openPublication(group.type, item)}
                      />
                    ))}
                  </motion.div>
                ) : (
                  <p className="pub-group__empty">Nothing published here yet.</p>
                )}

                <a
                  className="pub-group__more"
                  href={CATEGORY_ROUTE[group.type] ?? '#'}
                  aria-label={`Read more ${group.category.toLowerCase()}`}
                >
                  Read more <ArrowIcon />
                </a>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </section>

    {/* ---- "Opening…" veil while a clicked card's pop-up is being prepared ---- */}
    {openingVisible && !openItem && <OpeningOverlay />}

    {/* ---- Publication pop-up, matching the library pages ---- */}
    <BookModal
      book={activeType === 'poem' ? openItem.publication : null}
      books={libraryByType.poem ?? []}
      onClose={closePublication}
      onSelectBook={selectRelated}
    />
    <StoryModal
      story={activeType === 'story' ? openItem.publication : null}
      stories={libraryByType.story ?? []}
      onClose={closePublication}
      onSelectStory={selectRelated}
    />
    <NovelModal
      novel={activeType === 'novel' ? openItem.publication : null}
      novels={libraryByType.novel ?? []}
      onClose={closePublication}
      onSelectNovel={selectRelated}
    />
    <ArticleModal
      article={activeType === 'article' ? openItem.publication : null}
      articles={libraryByType.article ?? []}
      onClose={closePublication}
      onSelectArticle={selectRelated}
    />
    </>
  )
}
