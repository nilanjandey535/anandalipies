import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { STORIES_HERO_IMAGE } from './storiesData'
import './StoriesHero.css'

/* ---- Decorative open-book / quill icon ---- */
function BookQuillIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true" className="stories-hero__icon">
      <path
        d="M24 12C20 9 14 8 8 9v26c6-1 12 0 16 3 4-3 10-4 16-3V9c-6-1-12 0-16 3z"
        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      />
      <path d="M24 12v26" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <path
        d="M38 4c0 0 4 5 1 11-3 6-9 8-13 9 2-3 4-6 6-9"
        stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}

export default function StoriesHero() {
  const prefersReduced = useReducedMotion()

  /* Elements rise into place, staggered down the column. */
  const fadeUp = (delay = 0) => ({
    hidden: { opacity: 0, y: prefersReduced ? 0 : 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.65, ease: [0.25, 0.1, 0.25, 1], delay },
    },
  })

  /* The headline slides up from behind a mask instead of fading. */
  const lineReveal = (delay = 0) => ({
    hidden: { y: prefersReduced ? '0%' : '115%' },
    visible: {
      y: '0%',
      transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1], delay },
    },
  })

  return (
    <section className="stories-hero" id="stories" aria-labelledby="stories-hero-heading">

      {/* ---- Subtle vintage background photograph + ambient light ---- */}
      <div className="stories-hero__bg" aria-hidden="true">
        <img src={STORIES_HERO_IMAGE} alt="" className="stories-hero__bg-img" />
        <div className="stories-hero__bg-overlay" />

        <span className="stories-hero__glow stories-hero__glow--a" />
        <span className="stories-hero__glow stories-hero__glow--b" />

        <span className="stories-hero__mote stories-hero__mote--1" />
        <span className="stories-hero__mote stories-hero__mote--2" />
        <span className="stories-hero__mote stories-hero__mote--3" />
        <span className="stories-hero__mote stories-hero__mote--4" />
        <span className="stories-hero__mote stories-hero__mote--5" />

        <span className="stories-hero__watermark">গল্প</span>
      </div>

      <div className="container stories-hero__inner">

        {/* ---- Left column: text ---- */}
        <div className="stories-hero__content">

          <motion.p
            className="stories-hero__eyebrow"
            variants={fadeUp(0)}
            initial="hidden"
            animate="visible"
          >
            <span className="stories-hero__eyebrow-dot" aria-hidden="true" />
            <span className="section-label">ANANDA LIPIES · STORY COLLECTION</span>
            <span className="stories-hero__eyebrow-rule" aria-hidden="true" />
          </motion.p>

          {/* Title — masked line reveal + a drawn ink stroke underneath */}
          <motion.h1
            id="stories-hero-heading"
            className="stories-hero__title"
            initial="hidden"
            animate="visible"
          >
            <span className="stories-hero__title-mask">
              <motion.span className="stories-hero__title-line" variants={lineReveal(0.08)}>
                Stories Collection
              </motion.span>
            </span>

            <motion.svg
              className="stories-hero__underline"
              viewBox="0 0 320 12"
              preserveAspectRatio="none"
              fill="none"
              aria-hidden="true"
            >
              <motion.path
                d="M3 8.6C58 3.1 116 10.6 172 5.7C214 2 268 3.5 317 7.4"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                variants={{
                  hidden: { pathLength: prefersReduced ? 1 : 0, opacity: prefersReduced ? 1 : 0 },
                  visible: {
                    pathLength: 1,
                    opacity: 1,
                    transition: { delay: 0.5, duration: 1.25, ease: 'easeInOut' },
                  },
                }}
              />
            </motion.svg>

            <motion.span className="stories-hero__title-bn" variants={fadeUp(0.42)}>
              — গল্পের ঝুলি
            </motion.span>
          </motion.h1>

          <motion.p
            className="stories-hero__intro stories-hero__intro--en"
            variants={fadeUp(0.2)}
            initial="hidden"
            animate="visible"
          >
            Every story has a world of its own. Step inside, discover its characters
            and experience the emotions hidden between its pages.
          </motion.p>

          <motion.p
            className="stories-hero__intro stories-hero__intro--bn"
            variants={fadeUp(0.3)}
            initial="hidden"
            animate="visible"
          >
            প্রতিটি গল্পের রয়েছে নিজস্ব এক জগৎ। চরিত্রের সঙ্গে পরিচিত হোন,
            অনুভব করুন প্রতিটি মুহূর্ত, আর হারিয়ে যান গল্পের পাতায়।
          </motion.p>

          <motion.div
            className="stories-hero__cta-row"
            variants={fadeUp(0.4)}
            initial="hidden"
            animate="visible"
          >
            <a href="#stories-collection" className="btn-primary">
              Read the Stories
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </a>
            <a href="#stories-featured" className="btn-outline">
              Featured Stories
            </a>
          </motion.div>
        </div>

        {/* ---- Right column: decorative panel ---- */}
        <motion.div
          className="stories-hero__panel"
          variants={fadeUp(0.18)}
          initial="hidden"
          animate="visible"
          aria-hidden="true"
        >
          <div className="stories-hero__stage">
            {/* Offset sheets behind the card give it the feel of a stack of pages */}
            <span className="stories-hero__sheet stories-hero__sheet--back" />
            <span className="stories-hero__sheet stories-hero__sheet--mid" />

            <div className="stories-hero__panel-card">
              <span className="stories-hero__panel-medallion">
                <BookQuillIcon />
              </span>
              <p className="stories-hero__panel-text">
                A collection of imagination, emotions and experiences.
              </p>
            </div>
          </div>

          <div className="stories-hero__ornament">
            <span className="stories-hero__ornament-line" />
            <span className="stories-hero__ornament-text">গল্পের জগৎ</span>
            <span className="stories-hero__ornament-line" />
          </div>
        </motion.div>

      </div>
    </section>
  )
}
