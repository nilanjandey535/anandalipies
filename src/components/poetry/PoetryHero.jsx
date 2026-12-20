import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import './PoetryHero.css'

/* ---- Shown until real publications arrive (or when the API fails) ---- */
const FALLBACK_VERSE = [
  'আলো নিভে গেলে জানলা দিয়ে',
  'চাঁদের ছায়া আসে,',
  'কথা না বলেও বুঝিয়ে দেয়—',
  'ভালোবাসা ভাষায় থাকে না।',
]
const FALLBACK_TITLE = 'আলোর ভাষা'
const FALLBACK_COLLECTION = 'প্রথম সংকলন'
const FALLBACK_RANGE = '২০২৪ – ২০২৬'

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']

/** 48 → "৪৮". */
function toBengaliDigits(value) {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)])
}

/* The `year` column is optional — fall back to the publish date. */
function publicationYear(item) {
  const year = Number(item.year)
  if (Number.isInteger(year) && year > 0) return year
  const fromDate = item.publishedAt ? new Date(item.publishedAt).getFullYear() : NaN
  return Number.isInteger(fromDate) ? fromDate : null
}

/* =========================================================
   ICONS
   ========================================================= */
function QuillIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true" className="poetry-hero__quill-icon">
      <path
        d="M38 6C38 6 44 14 38 24C32 34 20 40 10 42C13 37 16 32 19 27C22 22 27 18 33 16C27 18 22 24 20 29"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      />
      <path d="M20 29L15 42" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
      <path d="M38 6C30 9 22 15 20 29" stroke="currentColor" strokeWidth="1.2"
        strokeLinecap="round" opacity="0.25" strokeDasharray="2.5 3.5" />
      <circle cx="11" cy="42" r="1.5" fill="currentColor" opacity="0.4" />
    </svg>
  )
}

function ArrowRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

/* ---- Thin ornamental divider ---- */
function OrnamentDivider({ label }) {
  return (
    <div className="poetry-hero__ornament" aria-hidden="true">
      <span className="poetry-hero__ornament-line" />
      <QuillIcon />
      <span className="poetry-hero__ornament-text">{label}</span>
      <span className="poetry-hero__ornament-line" />
    </div>
  )
}

/* =========================================================
   COUNT-UP FIGURE
   Counts from 0 to `value` the first time it scrolls into view.
   Renders the final number straight away when motion is reduced.
   ========================================================= */
function StatNumber({ value, reduced }) {
  const nodeRef = useRef(null)
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (reduced) return undefined
    const node = nodeRef.current
    if (!node) return undefined

    let frame = 0
    let startedAt = 0
    const duration = 1400

    function step(now) {
      if (!startedAt) startedAt = now
      const progress = Math.min((now - startedAt) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setCount(Math.round(value * eased))
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return
      observer.disconnect()
      frame = requestAnimationFrame(step)
    }, { threshold: 0.4 })

    observer.observe(node)

    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [value, reduced])

  return (
    <span ref={nodeRef} className="poetry-hero__stat-num">
      {toBengaliDigits(reduced ? value : count)}
    </span>
  )
}

export default function PoetryHero({ publications = [] }) {
  const prefersReduced = useReducedMotion()

  /* ---- Figures derived from the real publications ---- */
  const stats = useMemo(() => {
    const collections = new Set()
    const years = []

    for (const item of publications) {
      if (item.collection) collections.add(item.collection)
      const year = publicationYear(item)
      if (year !== null) years.push(year)
    }

    return {
      poems: publications.length,
      collections: collections.size,
      firstYear: years.length ? Math.min(...years) : null,
      lastYear: years.length ? Math.max(...years) : null,
    }
  }, [publications])

  /* The author's featured poem if one is set, otherwise the newest. */
  const featured = useMemo(() => {
    if (!publications.length) return null
    return publications.find((item) => item.featured) ?? publications[0]
  }, [publications])

  const verseLines = useMemo(() => {
    const lines = Array.isArray(featured?.lines) ? featured.lines : []
    const trimmed = lines.map((line) => line.trim()).filter(Boolean).slice(0, 4)
    return trimmed.length ? trimmed : FALLBACK_VERSE
  }, [featured])

  const statItems = useMemo(() => {
    if (!stats.poems) return []
    const items = [{ value: stats.poems, label: 'কবিতা' }]
    if (stats.collections > 0) items.push({ value: stats.collections, label: 'সংকলন' })
    if (stats.firstYear) items.push({ value: stats.firstYear, label: 'থেকে লেখা' })
    return items
  }, [stats])

  const yearRange = stats.firstYear
    ? stats.firstYear === stats.lastYear
      ? toBengaliDigits(stats.firstYear)
      : `${toBengaliDigits(stats.firstYear)} – ${toBengaliDigits(stats.lastYear)}`
    : FALLBACK_RANGE

  /* Elements rise into place, staggered down the column. */
  const riseIn = (delay = 0) => ({
    hidden: { opacity: 0, y: prefersReduced ? 0 : 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.62, ease: [0.25, 0.1, 0.25, 1], delay },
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

  const popIn = (delay = 0) => ({
    hidden: { opacity: 0, scale: prefersReduced ? 1 : 0.7 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay },
    },
  })

  return (
    <section className="poetry-hero" id="poetry" aria-labelledby="poetry-hero-heading">

      {/* ---- Ambient background ---- */}
      <div className="poetry-hero__bg" aria-hidden="true">
        <span className="poetry-hero__glow poetry-hero__glow--a" />
        <span className="poetry-hero__glow poetry-hero__glow--b" />
        <div className="poetry-hero__lines" />
        <span className="poetry-hero__mote poetry-hero__mote--1" />
        <span className="poetry-hero__mote poetry-hero__mote--2" />
        <span className="poetry-hero__mote poetry-hero__mote--3" />
        <span className="poetry-hero__mote poetry-hero__mote--4" />
        <span className="poetry-hero__mote poetry-hero__mote--5" />
        <span className="poetry-hero__watermark">কবিতা</span>
      </div>

      <div className="container poetry-hero__inner">

        {/* ================= Left column — copy ================= */}
        <div className="poetry-hero__content">

          {/* Category eyebrow */}
          <motion.p
            className="poetry-hero__eyebrow"
            variants={riseIn(0)}
            initial="hidden"
            animate="visible"
          >
            <span className="poetry-hero__eyebrow-dot" aria-hidden="true" />
            <span className="section-label">কবিতা · Poetry</span>
            <span className="poetry-hero__eyebrow-rule" aria-hidden="true" />
          </motion.p>

          {/* Title — masked line reveal + a drawn ink stroke underneath */}
          <motion.h1
            id="poetry-hero-heading"
            className="poetry-hero__title"
            initial="hidden"
            animate="visible"
          >
            <span className="poetry-hero__title-mask">
              <motion.span className="poetry-hero__title-line" variants={lineReveal(0.08)}>
                শব্দের গভীরে
              </motion.span>
            </span>

            <motion.svg
              className="poetry-hero__underline"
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

            <motion.span className="poetry-hero__title-en" variants={riseIn(0.42)}>
              — In the Depths of Words
            </motion.span>
          </motion.h1>

          {/* Bengali introduction */}
          <motion.p
            className="poetry-hero__intro poetry-hero__intro--bn"
            variants={riseIn(0.5)}
            initial="hidden"
            animate="visible"
          >
            কবিতা কেবল শব্দের সারি নয়—এটি অনুভূতির স্পন্দন, স্মৃতির আলো,
            আর হৃদয়ের অব্যক্ত কথার ভাষা। এখানে প্রতিটি পঙক্তি লেখা হয়েছে
            বুকের গভীর থেকে।
          </motion.p>

          {/* English subtitle */}
          <motion.p
            className="poetry-hero__intro poetry-hero__intro--en"
            variants={riseIn(0.58)}
            initial="hidden"
            animate="visible"
          >
            Poetry is not merely a row of words — it is the pulse of emotion,
            the light of memory, and the language of things the heart cannot speak aloud.
            Every line here is written from the deepest chamber of the soul.
          </motion.p>

          {/* Author & years */}
          <motion.p
            className="poetry-hero__meta"
            variants={riseIn(0.66)}
            initial="hidden"
            animate="visible"
          >
            <span>Ananda Manna</span>
            <span className="poetry-hero__meta-dot" aria-hidden="true" />
            <span>{yearRange}</span>
          </motion.p>

          {/* Primary action */}
          <motion.div
            className="poetry-hero__cta-row"
            variants={riseIn(0.74)}
            initial="hidden"
            animate="visible"
          >
            <a href="#poetry-collection" className="btn-primary">
              Browse All Poems
              <ArrowRightIcon />
            </a>
          </motion.div>
        </div>

        {/* ================= Right column — verse stage ================= */}
        <div className="poetry-hero__panel">
          <motion.div
            className="poetry-hero__stage"
            initial="hidden"
            animate="visible"
          >
            {/* Stacked sheets behind the card give it depth */}
            <span className="poetry-hero__sheet poetry-hero__sheet--back" aria-hidden="true" />
            <span className="poetry-hero__sheet poetry-hero__sheet--mid" aria-hidden="true" />

            <figure className="poetry-hero__verse-card">
              <motion.span className="poetry-hero__quote" variants={popIn(0.2)} aria-hidden="true">“</motion.span>

              <blockquote className="poetry-hero__verse">
                {verseLines.map((line, index) => (
                  <motion.span
                    key={line}
                    className="poetry-hero__verse-line"
                    variants={riseIn(0.3 + index * 0.08)}
                  >
                    {line}
                  </motion.span>
                ))}
              </blockquote>

              <figcaption className="poetry-hero__verse-footer">
                <span className="poetry-hero__verse-title">
                  {featured?.title || FALLBACK_TITLE}
                </span>
                <span className="poetry-hero__verse-collection">
                  {featured?.collection || FALLBACK_COLLECTION}
                </span>
              </figcaption>
            </figure>
          </motion.div>

          {statItems.length > 0 && (
            <motion.div
              className="poetry-hero__stats"
              variants={riseIn(0.6)}
              initial="hidden"
              animate="visible"
            >
              {statItems.map((stat, index) => (
                <Fragment key={stat.label}>
                  {index > 0 && <span className="poetry-hero__stat-sep" />}
                  <div className="poetry-hero__stat">
                    <StatNumber value={stat.value} reduced={prefersReduced} />
                    <span className="poetry-hero__stat-label">{stat.label}</span>
                  </div>
                </Fragment>
              ))}
            </motion.div>
          )}

          <motion.div variants={riseIn(0.68)} initial="hidden" animate="visible">
            <OrnamentDivider label="কবিতার জগৎ" />
          </motion.div>
        </div>

      </div>
    </section>
  )
}
