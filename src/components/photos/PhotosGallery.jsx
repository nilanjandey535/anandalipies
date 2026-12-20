import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useGalleryPhotos } from '../../hooks/useGalleryPhotos'
import { useReturnFocus } from '../../hooks/useReturnFocus'
import './PhotosGallery.css'

/* Which media_assets rows feed this page. */
const GALLERY_MEDIA_TYPE = 'home_gallery'

/* Cursor-based pagination: images loaded per request. */
const PHOTOS_PER_PAGE = 15

function ExpandIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function ChevronLeftIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

/* Derive the masonry tile shape from the stored image dimensions. */
function orientationOf(photo) {
  if (!photo.width || !photo.height) return 'square'
  if (photo.height > photo.width) return 'portrait'
  if (photo.width > photo.height) return 'landscape'
  return 'square'
}

/* =========================================================
   LIGHTBOX
   ========================================================= */
function PhotoLightbox({ photos, index, onClose, onStep, reduced }) {
  const photo = photos[index]

  /* Closing returns the reader to the thumbnail they opened, at the same scroll. */
  useReturnFocus()

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onStep(-1)
      if (e.key === 'ArrowRight') onStep(1)
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, onStep])

  if (!photo) return null

  return (
    <motion.div
      className="pg-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph ${index + 1} of ${photos.length} — enlarged`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.28 }}
      onClick={onClose}
    >
      <button
        type="button"
        className="pg-lightbox__close"
        onClick={onClose}
        aria-label="Close photograph"
      >
        <CloseIcon />
      </button>

      <button
        type="button"
        className="pg-lightbox__nav pg-lightbox__nav--prev"
        onClick={(e) => { e.stopPropagation(); onStep(-1) }}
        aria-label="Previous photograph"
      >
        <ChevronLeftIcon />
      </button>

      <motion.figure
        className="pg-lightbox__figure"
        key={photo.id}
        initial={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduced ? 0 : 0.34, ease: [0.25, 0.1, 0.25, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <img src={photo.src} alt={photo.alt} className="pg-lightbox__image" />
        <figcaption className="pg-lightbox__counter">
          {index + 1} / {photos.length}
        </figcaption>
      </motion.figure>

      <button
        type="button"
        className="pg-lightbox__nav pg-lightbox__nav--next"
        onClick={(e) => { e.stopPropagation(); onStep(1) }}
        aria-label="Next photograph"
      >
        <ChevronRightIcon />
      </button>
    </motion.div>
  )
}

/* =========================================================
   GALLERY PAGE BODY
   ========================================================= */
export default function PhotosGallery() {
  const reduced = useReducedMotion()

  const { photos, loading, error, hasMore, loadingMore, loadMore } = useGalleryPhotos({
    mediaType: GALLERY_MEDIA_TYPE,
    pageSize: PHOTOS_PER_PAGE,
  })

  const [openIndex, setOpenIndex] = useState(null)
  const sentinelRef = useRef(null)

  /* Close the lightbox if its photograph is no longer available. */
  const lightboxKey = `${openIndex}|${photos.length}`
  const [prevLightboxKey, setPrevLightboxKey] = useState(lightboxKey)
  if (prevLightboxKey !== lightboxKey) {
    setPrevLightboxKey(lightboxKey)
    if (openIndex !== null && openIndex >= photos.length) setOpenIndex(null)
  }

  /* Fetch the next page automatically as the sentinel scrolls into view. */
  useEffect(() => {
    if (loading || loadingMore || !hasMore || error) return undefined
    const node = sentinelRef.current
    if (!node) return undefined
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) loadMore() },
      { rootMargin: '300px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [loading, loadingMore, hasMore, error, loadMore])

  const step = useCallback((delta) => {
    setOpenIndex((i) => {
      if (i === null || photos.length === 0) return i
      return (i + delta + photos.length) % photos.length
    })
  }, [photos.length])

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } },
  }

  const gridVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.06 } },
  }

  const cardVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 26 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1] } },
  }

  return (
    <section className="pg" id="photos-gallery" aria-labelledby="pg-heading">
      <div className="container">

        {/* ---- Hero / intro ---- */}
        <motion.header
          className="pg__hero"
          variants={headerVariants}
          initial="hidden"
          animate="visible"
        >
          <div className="ornament pg__ornament">
            <span>আলোকচিত্র · Photography</span>
          </div>

          <h1 id="pg-heading" className="pg__heading">আলোকচিত্র গ্যালারি</h1>
          <p className="pg__subheading">Through the Lens — A Visual Collection</p>
          <p className="pg__intro">
            A handpicked selection of photographs chosen by the author — light, rain,
            old books and quiet roads, kept exactly as they were first seen.
          </p>

          {!loading && photos.length > 0 && (
            <div className="pg__count">
              <span className="pg__count-num">{photos.length}</span>
              <span className="pg__count-label">Photographs</span>
            </div>
          )}
        </motion.header>

        {/* ---- Loading: shimmer placeholders ---- */}
        {loading && (
          <div className="pg__grid" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="pg__skeleton" />)}
          </div>
        )}

        {/* ---- Error: backend or database unreachable ---- */}
        {!loading && error && photos.length === 0 && (
          <div className="pg__status" role="alert">
            <div className="pg__status-icon" aria-hidden="true">⚠️</div>
            <p className="pg__status-text">{error}</p>
          </div>
        )}

        {/* ---- Loaded but nothing published ---- */}
        {!loading && !error && photos.length === 0 && (
          <div className="pg__status">
            <div className="pg__status-icon" aria-hidden="true">📷</div>
            <p className="pg__status-text">No photographs yet.</p>
          </div>
        )}

        {/* ---- Masonry grid (images only) ---- */}
        {!loading && photos.length > 0 && (
          <motion.div
            className="pg__grid"
            variants={gridVariants}
            initial="hidden"
            animate="visible"
          >
            {photos.map((photo, i) => (
              <motion.button
                key={photo.id}
                type="button"
                variants={cardVariants}
                className={`pg-card pg-card--${orientationOf(photo)}`}
                onClick={() => setOpenIndex(i)}
                aria-label={`Open photograph ${i + 1}`}
              >
                <img src={photo.src} alt={photo.alt} className="pg-card__img" loading="lazy" />
                <span className="pg-card__veil" aria-hidden="true" />
                <span className="pg-card__expand" aria-hidden="true">
                  <ExpandIcon />
                </span>
              </motion.button>
            ))}
          </motion.div>
        )}

        {/* ---- Error while loading further pages ---- */}
        {!loading && error && photos.length > 0 && (
          <p className="pg__inline-error" role="alert">{error}</p>
        )}

        {/* ---- Cursor-based pagination: loads more as you scroll ---- */}
        {!loading && hasMore && !error && (
          <div ref={sentinelRef} className="pg__more" style={{ minHeight: 56 }}>
            {loadingMore && <span className="pg__more-loading">Loading more…</span>}
          </div>
        )}
      </div>

      {/* ---- Lightbox ---- */}
      <AnimatePresence>
        {openIndex !== null && (
          <PhotoLightbox
            photos={photos}
            index={openIndex}
            reduced={reduced}
            onClose={() => setOpenIndex(null)}
            onStep={step}
          />
        )}
      </AnimatePresence>
    </section>
  )
}
