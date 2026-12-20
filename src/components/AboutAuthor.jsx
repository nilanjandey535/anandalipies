import { useRef, useEffect, useState } from 'react'
import authorImg from '../assets/author.jpeg'
import Link from './Link'
import './AboutAuthor.css'

/* ---- Hook: fires once when section scrolls into view ---- */
function useScrollReveal(threshold = 0.25) {
  const ref = useRef(null)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // If already in view on mount (e.g. short pages), reveal immediately
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight * (1 - threshold)) {
      setRevealed(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true)
          observer.disconnect() // animate only once
        }
      },
      { threshold }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [threshold])

  return [ref, revealed]
}

/* ---- Arrow icon for CTA ---- */
function ArrowIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

/* ================================================================
   MAIN COMPONENT
   ================================================================ */
export default function AboutAuthor() {
  const [sectionRef, revealed] = useScrollReveal(0.2)

  return (
    <section
      ref={sectionRef}
      className="about"
      id="about-author"
      aria-labelledby="about-heading"
    >
      <div className="container">
        <div className="about__grid">

          {/* ======================================================
              LEFT — Author Photograph (38%)
              ====================================================== */}
          <div className={`about__image-col${revealed ? ' revealed' : ''}`}>

            {/* Photo frame with decorative rings */}
            <div className="about__photo-frame">
              <img
                src={authorImg}
                alt="Ananda Manna — Author portrait"
                className="about__photo"
                loading="lazy"
                decoding="async"
              />
              {/* Decorative concentric rings */}
              <div className="about__photo-ring"           aria-hidden="true" />
              <div className="about__photo-ring about__photo-ring--outer" aria-hidden="true" />
            </div>

            {/* Name below photo */}
            <div>
              <p className="about__photo-name-en">Ananda Manna</p>
              <p className="about__photo-name-bn" lang="bn">আনন্দ মান্না</p>
            </div>
          </div>

          {/* ======================================================
              RIGHT — Biography (62%)
              ====================================================== */}
          <div className={`about__text-col${revealed ? ' revealed' : ''}`}>

            {/* Section heading — h2 for SEO & aria-labelledby target */}
            <h2 id="about-heading" className="about__section-heading">
              About the Author
            </h2>

            {/* Eyebrow label */}
            <div className="about__eyebrow" aria-hidden="true">
              <span className="about__eyebrow-line" />
              <span className="section-label">About the Author · লেখক পরিচিতি</span>
            </div>


            {/* Bengali introduction */}
            <p className="about__intro-bn" lang="bn">
              <span className="about__lead">লেখাই আমার পৃথিবীকে বোঝার ভাষা</span> - আনন্দ মান্না Ananda Lipies এর প্রতিষ্ঠাতা ও লেখক। তিনি কবিতা, ছোট গল্প ও উপন্যাস লেখেন - প্রেম, বিচ্ছেদ, নীরবতা আর না-বলা অনুভূতি নিয়ে।
            </p>

            {/* English introduction */}
            <p className="about__intro-en">
              <span className="about__lead">Writing is how I make sense of the world</span> - Ananda Manna is the founder and author of Ananda Lipies. He writes poetry, short stories and novels about love, loss, silence and feelings words cannot say
            </p>

            {/* Gold divider */}
            <div className="about__divider" aria-hidden="true" />

            {/* CTA */}
            <Link
              to="/about"
              className="about__cta"
              id="about-know-more-btn"
              aria-label="Know more about Ananda Manna — navigate to About page"
            >
              Know More About Me
              <span className="about__cta-arrow" aria-hidden="true">
                <ArrowIcon />
              </span>
            </Link>
          </div>

        </div>
      </div>
    </section>
  )
}
