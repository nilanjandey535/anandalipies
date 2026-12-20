import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { NOVELS_HERO_IMAGE } from './novelsData'
import './NovelsHero.css'

export default function NovelsHero({ publications = [] }) {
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
    <section className="novels-hero" id="novels" aria-labelledby="novels-hero-heading">
      <div className="novels-hero__inner container">
        <div className="novels-hero__content">
          <motion.span
            className="novels-hero__eyebrow section-label"
            variants={fadeUp(0)}
            initial="hidden"
            animate="visible"
          >
            Ananda Lipies · Novel Collection
          </motion.span>

          <motion.h1
            id="novels-hero-heading"
            className="novels-hero__title"
            variants={fadeUp(0.08)}
            initial="hidden"
            animate="visible"
          >
            The World of Novels
            <span className="novels-hero__title-bn" lang="bn">উপন্যাসের জগৎ</span>
          </motion.h1>

          <motion.p
            className="novels-hero__intro novels-hero__intro--en"
            variants={fadeUp(0.16)}
            initial="hidden"
            animate="visible"
          >
            Every book opens a new world. Explore unforgettable characters,
            extraordinary journeys and stories that stay with you.
          </motion.p>

          <motion.p
            className="novels-hero__intro novels-hero__intro--bn"
            lang="bn"
            variants={fadeUp(0.22)}
            initial="hidden"
            animate="visible"
          >
            প্রতিটি উপন্যাস একটি নতুন জগতের দরজা খুলে দেয়। পরিচিত হোন নতুন
            চরিত্রের সঙ্গে, অনুভব করুন জীবনের নানা অধ্যায়।
          </motion.p>

          <motion.div
            className="novels-hero__actions"
            variants={fadeUp(0.28)}
            initial="hidden"
            animate="visible"
          >
            <a href="#novels-collection" className="btn-primary">
              Explore Novels
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </a>
            <a href="#novels-featured" className="btn-outline">Featured Novels</a>
          </motion.div>
        </div>

        <motion.div
          className="novels-hero__visual"
          variants={fadeUp(0.16)}
          initial="hidden"
          animate="visible"
        >
          <img
            src={NOVELS_HERO_IMAGE}
            alt="A stack of antique books beside a warm reading lamp"
            className="novels-hero__image"
          />
          <div className="novels-hero__visual-overlay" aria-hidden="true" />
          <div className="novels-hero__caption">
            <span className="novels-hero__caption-number">{publications.length}</span>
            <span className="novels-hero__caption-copy">
              Novels to get lost in
              <span lang="bn">গল্পের নতুন জগতে</span>
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
