import heroHomeImg from '../assets/hero_home.png'
import './Hero.css'

/* Arrow icon for CTA */
function ArrowRight() {
  return (
    <svg
      width="16" height="16" viewBox="0 0 24 24"
      fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}

export default function Hero() {
  /* Smooth-scroll CTA handler */
  const handleExploreCick = (e) => {
    e.preventDefault()
    const target = document.getElementById('publications')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <section className="hero" id="home" aria-label="Hero banner">

      {/* ---- Background image ---- */}
      <img
        src={heroHomeImg}
        alt="A golden sunset over a calm river with a feather quill in an ink bottle resting on a stack of vintage books — evoking literary contemplation"
        className="hero__bg"
        width="1920"
        height="1080"
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />

      {/* ---- Gradient overlay (dark left → light right) ---- */}
      <div className="hero__overlay" aria-hidden="true" />

      {/* ---- Text content block (left-aligned) ---- */}
      <div className="hero__content">
        <div className="hero__text-block">

          {/* Eyebrow */}
          <div className="hero__eyebrow" aria-hidden="true">
            <span className="hero__eyebrow-line" />
            <span className="hero__eyebrow-text">আনন্দ লিপি · Ananda Lipies</span>
          </div>

          {/* Bengali main heading — animation 1 (0ms delay) */}
          <h1 className="hero__heading">
            আমি কেবল পৃষ্ঠায় শব্দই লিখি না; বরং অনুভূতির গভীর ভাষার মাধ্যমে আমার আত্মার অবর্ণনীয় জটিলতাগুলোকে অমর করে তুলি।
          </h1>

          {/* English subtitle — animation 2 (200ms delay) */}
          <p className="hero__subtitle">
            I do not merely inscribe words upon a page; I immortalise the ineffable intricacies of my soul through the profound language of emotions.
          </p>

          {/* Author credit — animation 3 (350ms delay) */}
          <p className="hero__author">
            &mdash; By <em>Ananda Manna</em>
          </p>

          {/* CTA — animation 4 (500ms delay) */}
          <a
            href="#publications"
            className="hero__cta"
            onClick={handleExploreCick}
            aria-label="Explore Ananda Manna's writings — scroll to featured publications"
          >
            Explore My Writings
            <ArrowRight />
          </a>
        </div>
      </div>
    </section>
  )
}
