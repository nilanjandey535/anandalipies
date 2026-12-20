import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { ARTICLES_HERO_IMAGE } from './articlesData'
import './ArticlesHero.css'

export default function ArticlesHero({ publications = [] }) {
  const reduced = useReducedMotion()

  const fadeUp = (delay = 0) => ({
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay },
    },
  })

  return (
    <section className="articles-hero" id="articles" aria-labelledby="articles-hero-heading">
      <div className="articles-hero__inner container">
        <div className="articles-hero__content">
          <motion.span
            className="articles-hero__eyebrow section-label"
            variants={fadeUp(0)}
            initial="hidden"
            animate="visible"
          >
            Ananda Lipies · Essays & Articles
          </motion.span>

          <motion.h1
            id="articles-hero-heading"
            className="articles-hero__title"
            variants={fadeUp(0.08)}
            initial="hidden"
            animate="visible"
          >
            The World of Articles
            <span className="articles-hero__title-bn" lang="bn">প্রবন্ধের জগৎ</span>
          </motion.h1>

          <motion.p
            className="articles-hero__intro articles-hero__intro--en"
            variants={fadeUp(0.16)}
            initial="hidden"
            animate="visible"
          >
            Essays, criticism and reflection on literature and the life around
            it. Slower writing for readers who like to stay a while.
          </motion.p>

          <motion.p
            className="articles-hero__intro articles-hero__intro--bn"
            lang="bn"
            variants={fadeUp(0.22)}
            initial="hidden"
            animate="visible"
          >
            সাহিত্য আর তার আশপাশের জীবন নিয়ে প্রবন্ধ, সমালোচনা ও ভাবনা। ধীরে
            লেখা, তাদের জন্য যাঁরা একটু বেশি সময় নিয়ে পড়তে ভালোবাসেন।
          </motion.p>

          <motion.div
            className="articles-hero__actions"
            variants={fadeUp(0.28)}
            initial="hidden"
            animate="visible"
          >
            <a href="#articles-collection" className="btn-primary">
              Explore Articles
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </a>
            <a href="#articles-featured" className="btn-outline">Featured Articles</a>
          </motion.div>
        </div>

        <motion.div
          className="articles-hero__visual"
          variants={fadeUp(0.16)}
          initial="hidden"
          animate="visible"
        >
          <img
            src={ARTICLES_HERO_IMAGE}
            alt="An open journal and a pen resting on a warm wooden desk"
            className="articles-hero__image"
          />
          <div className="articles-hero__visual-overlay" aria-hidden="true" />
          <div className="articles-hero__caption">
            <span className="articles-hero__caption-number">{publications.length}</span>
            <span className="articles-hero__caption-copy">
              Articles to think with
              <span lang="bn">ভাবনার নতুন পাঠ</span>
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
