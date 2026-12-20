import './Quote.css'

export default function Quote() {
  return (
    <section className="quote-section" id="quote" aria-labelledby="quote-heading">
      <div className="container">
        <div className="quote-section__inner">

          {/* Visually-hidden section heading for SEO & accessibility */}
          <h2 id="quote-heading" className="sr-only">Literary Voice — Featured Quote</h2>

          {/* Top decorative mark */}
          <div className="quote-section__mark" aria-hidden="true">
            <span className="quote-section__mark-line quote-section__mark-line--left" />
            <div className="quote-section__mark-diamond">
              <span />
              <span />
              <span />
            </div>
            <span className="quote-section__mark-line" />
          </div>

          {/* Opening quote glyph */}
          <span className="quote-section__glyph" aria-hidden="true">&ldquo;</span>

          {/* Bengali quote */}
            <p className="quote-section__text">
              শব্দ কখনও শুধু শব্দ নয়, কখনও তারা হয়ে ওঠে না বলা অনুভূতির একমাত্র ভাষা।
            </p>

            {/* Attribution */}
            <footer className="quote-section__attribution">
              <div className="quote-section__divider" aria-hidden="true" />
              <cite>
                <span className="quote-section__author">Ananda Lipies</span>
                <span className="quote-section__work">— লেখকের ডায়েরি থেকে</span>
              </cite>
            </footer>
        </div>
      </div>
    </section>
  )
}
