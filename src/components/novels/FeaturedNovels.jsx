import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import NovelCover from './NovelCover'
import './FeaturedNovels.css'

/* Only publications the admin marked "Show on the home page" (featured). */
function selectHighlights(publications, limit = 6) {
  return publications.filter((novel) => novel.featured).slice(0, limit)
}

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  )
}

function FeaturedNovelCard({ novel, index, reduced, onOpen }) {
  const variants = {
    hidden: { opacity: 0, y: reduced ? 0 : 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1], delay: index * 0.08 },
    },
  }

  return (
    <motion.article
      className="featured-novel-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      aria-label={`Featured novel: ${novel.title}`}
    >
      <div className="featured-novel-card__cover-button">
        <NovelCover novel={novel} className="featured-novel-card__cover" />
      </div>

      <div className="featured-novel-card__body">
        <div className="featured-novel-card__topline">
          <span className="featured-novel-card__pill">Featured Novel</span>
          <span className="featured-novel-card__genre">
            {novel.genre} <span aria-hidden="true">·</span> {novel.language}
          </span>
        </div>

        <h3 className="featured-novel-card__title">{novel.title}</h3>
        {novel.titleBn && <p className="featured-novel-card__title-bn" lang="bn">{novel.titleBn}</p>}
        <p className="featured-novel-card__author">By {novel.author || 'Ananda Manna'}</p>

        <p className="featured-novel-card__description">{novel.description}</p>
        {novel.descriptionBn && (
          <p className="featured-novel-card__description-bn" lang="bn">{novel.descriptionBn}</p>
        )}

        <div className="featured-novel-card__meta">
          <span>
            <BookIcon /> {novel.chapters.length} Chapters
          </span>
          {novel.pages ? <span>{novel.pages} Pages</span> : null}
          <span className={`featured-novel-card__status is-${(novel.status || '').toLowerCase()}`}>
            {novel.status}
          </span>
        </div>

        <button
          type="button"
          className="featured-novel-card__explore"
          onClick={() => onOpen(novel)}
        >
          Explore Novel <ArrowIcon />
        </button>
      </div>
    </motion.article>
  )
}

export default function FeaturedNovels({ publications = [], onOpenNovel }) {
  const reduced = useReducedMotion()
  const highlights = selectHighlights(publications)

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="featured-novels"
      id="novels-featured"
      aria-labelledby="featured-novels-heading"
    >
      <div className="container">
        <motion.header
          className="featured-novels__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.5 }}
        >
          <div>
            <h2 id="featured-novels-heading" className="featured-novels__title">Featured Novels</h2>
            <p className="featured-novels__title-bn" lang="bn">লেখকের বিশেষভাবে নির্বাচিত উপন্যাস</p>
          </div>
          <p className="featured-novels__subtitle">
            Three handpicked journeys, selected by the author.
          </p>
        </motion.header>

        <div className="featured-novels__list">
          {highlights.map((novel, index) => (
            <FeaturedNovelCard
              key={novel.id}
              novel={novel}
              index={index}
              reduced={reduced}
              onOpen={onOpenNovel}
            />
          ))}
        </div>

        <div className="featured-novels__footer">
          <a href="#novels-collection" className="btn-ghost">
            View All Novels <ArrowIcon />
          </a>
        </div>
      </div>
    </section>
  )
}
