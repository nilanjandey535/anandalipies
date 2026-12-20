import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import ArticleCover from './ArticleCover'
import './FeaturedArticles.css'

/* Only publications the admin marked "Show on the home page" (featured). */
function selectHighlights(publications, limit = 6) {
  return publications.filter((article) => article.featured).slice(0, limit)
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

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  )
}

function FeaturedArticleCard({ article, index, reduced, onOpen }) {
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
      className="featured-article-card"
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      aria-label={`Featured article: ${article.title}`}
    >
      <div className="featured-article-card__cover-button">
        <ArticleCover article={article} className="featured-article-card__cover" />
      </div>

      <div className="featured-article-card__body">
        <div className="featured-article-card__topline">
          <span className="featured-article-card__pill">Featured Article</span>
          <span className="featured-article-card__category">
            {article.category} <span aria-hidden="true">·</span> {article.language}
          </span>
        </div>

        <h3 className="featured-article-card__title">{article.title}</h3>
        {article.titleBn && <p className="featured-article-card__title-bn" lang="bn">{article.titleBn}</p>}
        <p className="featured-article-card__author">By {article.author || 'Ananda Manna'}</p>

        <p className="featured-article-card__description">{article.description}</p>
        {article.descriptionBn && (
          <p className="featured-article-card__description-bn" lang="bn">{article.descriptionBn}</p>
        )}

        <div className="featured-article-card__meta">
          <span>
            <ClockIcon /> {article.readMinutes} min read
          </span>
          <span>{article.sections.length} Sections</span>
          <span className={`featured-article-card__format is-${article.format.toLowerCase()}`}>
            {article.format}
          </span>
        </div>

        <button
          type="button"
          className="featured-article-card__explore"
          onClick={() => onOpen(article)}
        >
          Read Article <ArrowIcon />
        </button>
      </div>
    </motion.article>
  )
}

export default function FeaturedArticles({ publications = [], onOpenArticle }) {
  const reduced = useReducedMotion()
  const highlights = selectHighlights(publications)

  const headerVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
  }

  return (
    <section
      className="featured-articles"
      id="articles-featured"
      aria-labelledby="featured-articles-heading"
    >
      <div className="container">
        <motion.header
          className="featured-articles__header"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.5 }}
        >
          <div>
            <h2 id="featured-articles-heading" className="featured-articles__title">Featured Articles</h2>
            <p className="featured-articles__title-bn" lang="bn">লেখকের বিশেষভাবে নির্বাচিত প্রবন্ধ</p>
          </div>
          <p className="featured-articles__subtitle">
            Three handpicked essays, selected by the author.
          </p>
        </motion.header>

        <div className="featured-articles__list">
          {highlights.map((article, index) => (
            <FeaturedArticleCard
              key={article.id}
              article={article}
              index={index}
              reduced={reduced}
              onOpen={onOpenArticle}
            />
          ))}
        </div>

        <div className="featured-articles__footer">
          <a href="#articles-collection" className="btn-ghost">
            View All Articles <ArrowIcon />
          </a>
        </div>
      </div>
    </section>
  )
}
