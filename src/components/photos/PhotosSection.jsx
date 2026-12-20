import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useGalleryPhotos } from '../../hooks/useGalleryPhotos'
import Link from '../Link'
import './PhotosSection.css'

/* Auto-advance the spotlight frame. Pauses on hover/focus. */
const AUTOPLAY_MS = 5200

/* Which media_assets rows feed this section. */
const GALLERY_MEDIA_TYPE = 'home_gallery'

/* The home section shows only the six most recent photographs. */
const HOME_PHOTO_COUNT = 6

function ArrowIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

export default function PhotosSection() {
  const reduced = useReducedMotion()
  const { photos, loading, error } = useGalleryPhotos({
    mediaType: GALLERY_MEDIA_TYPE,
    pageSize: HOME_PHOTO_COUNT,
  })

  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  const current = photos[active] ?? photos[0]

  /* ---- Auto-advance the spotlight ---- */
  useEffect(() => {
    if (reduced || paused || photos.length <= 1) return undefined
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % photos.length)
    }, AUTOPLAY_MS)
    return () => window.clearInterval(id)
  }, [reduced, paused, photos.length])

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  const stageVariants = {
    hidden: { opacity: 0, x: reduced ? 0 : -28 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] } },
  }

  const railVariants = {
    hidden: { opacity: 0, x: reduced ? 0 : 28 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], staggerChildren: 0.07, delayChildren: 0.1 },
    },
  }

  const thumbVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
  }

  return (
    <section
      className="photos-section"
      id="photography"
      aria-labelledby="photos-section-heading"
    >
      <div className="container">

        {/* ---- Header ---- */}
        <motion.header
          className="photos-section__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
        >
          <div className="photos-section__heading-group">
            <div className="ornament photos-section__ornament">
              <span aria-hidden="true" />
              <span>আলোকচিত্র</span>
            </div>
            <h2 id="photos-section-heading" className="photos-section__heading">
              Photography
            </h2>
            <p className="photos-section__subheading">
              Through the Lens — A Visual Collection
            </p>
          </div>

          <Link to="/photos" className="photos-section__view-all">
            সম্পূর্ণ গ্যালারি <ArrowIcon />
          </Link>
        </motion.header>

        {/* ---- Loading: shimmer placeholders ---- */}
        {loading && (
          <div className="photos-section__body" aria-hidden="true">
            <div className="photos-section__skeleton-stage" />
            <div className="photos-section__skeleton-rail">
              {[1, 2, 3, 4].map((n) => <div key={n} className="photos-section__skeleton-thumb" />)}
            </div>
          </div>
        )}

        {/* ---- Error: backend or database unreachable ---- */}
        {!loading && error && (
          <div className="photos-section__status" role="alert">
            <div className="photos-section__status-icon" aria-hidden="true">⚠️</div>
            <p className="photos-section__status-text">{error}</p>
          </div>
        )}

        {/* ---- Loaded but nothing published ---- */}
        {!loading && !error && photos.length === 0 && (
          <div className="photos-section__status">
            <div className="photos-section__status-icon" aria-hidden="true">📷</div>
            <p className="photos-section__status-text">No photographs yet.</p>
          </div>
        )}

        {/* ---- Stage + Rail (images only) ---- */}
        {!loading && !error && photos.length > 0 && (
          <div
            className="photos-section__body"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
          >

            {/* Spotlight frame */}
            <motion.div
              className="photos-section__stage"
              variants={stageVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
            >
              <AnimatePresence mode="wait">
                <motion.figure
                  key={current.id}
                  className="photos-section__frame"
                  initial={{ opacity: 0, scale: reduced ? 1 : 1.05 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: reduced ? 1 : 0.985 }}
                  transition={{ duration: reduced ? 0 : 0.7, ease: [0.25, 0.1, 0.25, 1] }}
                >
                  <span className={`photos-section__img-wrap${reduced ? '' : ' is-kenburns'}`}>
                    <img
                      src={current.src}
                      alt={current.alt}
                      className="photos-section__frame-img"
                      loading="lazy"
                    />
                  </span>
                </motion.figure>
              </AnimatePresence>

              {/* Progress dots */}
              <div className="photos-section__dots" role="tablist" aria-label="Choose a photograph">
                {photos.map((photo, i) => (
                  <button
                    key={photo.id}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={`Photograph ${i + 1}`}
                    className={`photos-section__dot${i === active ? ' is-active' : ''}`}
                    onClick={() => setActive(i)}
                  >
                    <span className="photos-section__dot-fill" />
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Thumbnail rail */}
            <motion.div
              className="photos-section__rail"
              variants={railVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
            >
              {photos.map((photo, i) => (
                <motion.button
                  key={photo.id}
                  type="button"
                  variants={thumbVariants}
                  className={`photos-section__thumb${i === active ? ' is-active' : ''}`}
                  onClick={() => setActive(i)}
                  aria-label={`View photograph ${i + 1}`}
                >
                  <img src={photo.src} alt="" loading="lazy" />
                </motion.button>
              ))}
            </motion.div>

          </div>
        )}
      </div>
    </section>
  )
}
