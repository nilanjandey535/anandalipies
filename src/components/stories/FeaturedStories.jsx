import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import './FeaturedStories.css'

/* Only publications the admin marked "Show on the home page" (featured). */
function selectHighlights(publications, limit = 6) {
  return publications.filter((story) => story.featured).slice(0, limit)
}

/* ---- Clock / reading time icon ---- */
function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

/* ---- Featured story card ---- */
function FeaturedStoryCard({ story, index, reduced, onOpen }) {
  const variants = {
    hidden: { opacity: 0, y: reduced ? 0 : 26 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1], delay: index * 0.1 },
    },
  }

  return (
    <motion.article
      className="featured-story-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      aria-label={`Featured story: ${story.title}`}
    >
      {/* Cover — cinematic 16:9 */}
      <div className="featured-story-card__cover-btn">
        <div className="featured-story-card__cover">
          {story.coverImage ? (
            <img
              src={story.coverImage}
              alt={`${story.title} cover`}
              className="featured-story-card__image"
              loading="lazy"
            />
          ) : (
            <div className="featured-story-card__image" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Body */}
      <div className="featured-story-card__body">

        {/* Row: FEATURED STORY pill + genre */}
        <div className="featured-story-card__top-row">
          <span className="featured-story-card__pill">Featured Story</span>
          <span className="featured-story-card__genre">{story.genre}</span>
        </div>

        {/* Title */}
        <h3 className="featured-story-card__title">{story.title}</h3>

        {/* Byline: author + reading time */}
        <div className="featured-story-card__byline">
          <span className="featured-story-card__author">
            By {story.author || 'Ananda Manna'}
          </span>
          <span className="featured-story-card__sep" aria-hidden="true">·</span>
          <span className="featured-story-card__time">
            <ClockIcon />
            {story.readingTime}
          </span>
        </div>

        {/* Synopsis */}
        <p className="featured-story-card__synopsis">{story.description}</p>

        {/* Divider */}
        <div className="featured-story-card__divider" aria-hidden="true" />

        {/* Footer: publication date + read CTA */}
        <footer className="featured-story-card__footer">
          <span className="featured-story-card__date">
            {story.publicationDate}
          </span>
          <button
            type="button"
            className="featured-story-card__read-btn"
            onClick={() => onOpen && onOpen(story)}
            aria-label={`Read story: ${story.title}`}
          >
            Read Story
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
              strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </footer>

      </div>
    </motion.article>
  )
}

/* ================================================================
   MAIN COMPONENT
   ================================================================ */
export default function FeaturedStories({ publications = [], onOpenStory }) {
  const reduced = useReducedMotion()
  const highlights = selectHighlights(publications)

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="featured-stories"
      id="stories-featured"
      aria-labelledby="featured-stories-heading"
    >
      <div className="container">

        {/* ---- Section header ---- */}
        <motion.header
          className="featured-stories__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.5 }}
        >
          <h2 id="featured-stories-heading" className="featured-stories__title">
            Featured Stories
          </h2>
          <p className="featured-stories__title-bn">বিশেষভাবে নির্বাচিত গল্প</p>
          <p className="featured-stories__subtitle">
            Stories worth discovering, emotions worth remembering.
          </p>
        </motion.header>

        {/* ---- Featured grid ---- */}
        <div className="featured-stories__grid" role="list" aria-label="Featured stories">
          {highlights.map((story, i) => (
            <div key={story.id} role="listitem">
              <FeaturedStoryCard story={story} index={i} reduced={reduced} onOpen={onOpenStory} />
            </div>
          ))}
        </div>

        {/* ---- View all ---- */}
        <motion.div
          className="featured-stories__footer"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.8 }}
        >
          <a href="#stories-collection" className="btn-ghost">
            সব গল্প দেখুন
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
              strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </a>
        </motion.div>

      </div>
    </section>
  )
}
