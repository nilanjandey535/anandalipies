import { useEffect, useMemo, useRef, useState } from 'react'

import RichBlocks, { RichLines } from '../content/RichContent'
import { useReturnFocus } from '../../hooks/useReturnFocus'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/* Reader unit label — omitted for poems/stories, which have a single unit. */
function unitLabel(type, number) {
  if (number == null) return ''
  if (type === 'article') return `Section ${number}`
  if (type === 'poem' || type === 'story') return ''
  return `Chapter ${number}`
}

/* Map the reader payload into an ordered list of units dependless of type. */
function buildUnits(publication) {
  if (!publication) return []

  const chapters = Array.isArray(publication.chapters) ? publication.chapters : []
  if (chapters.length) {
    return chapters.map((chapter, index) => ({
      number: chapter.number ?? index + 1,
      title: chapter.title ?? publication.title,
      blocks: chapterBlocks(chapter),
    }))
  }

  const sections = Array.isArray(publication.sections) ? publication.sections : []
  if (sections.length) {
    return sections.map((section, index) => ({
      number: section.number ?? index + 1,
      title: section.title ?? publication.title,
      blocks: sectionBlocks(section),
    }))
  }

  if (Array.isArray(publication.blocks) && publication.blocks.length) {
    return [{ number: null, title: publication.title, blocks: publication.blocks, splitParagraphs: true }]
  }

  if (Array.isArray(publication.richLines) && publication.richLines.length) {
    return [{ number: null, title: publication.title, lines: publication.richLines }]
  }

  if (Array.isArray(publication.lines) && publication.lines.length) {
    return [
      {
        number: null,
        title: publication.title,
        lines: publication.lines.map((line) => (line === '' ? [] : [{ text: line }])),
      },
    ]
  }

  return []
}

/* Rich blocks, falling back to the plain paragraphs of older payloads. */
function chapterBlocks(chapter) {
  if (Array.isArray(chapter.blocks) && chapter.blocks.length) return chapter.blocks
  if (Array.isArray(chapter.content)) return chapter.content
  return (chapter.paragraphs || []).map((text) => ({ type: 'paragraph', text }))
}

function sectionBlocks(section) {
  if (Array.isArray(section.blocks) && section.blocks.length) return section.blocks
  return (section.paragraphs ?? []).map((text) => ({ type: 'paragraph', text }))
}

/**
 * Full-screen reader opened from a publication's "Start Reading" button or a
 * Table of Contents entry. Loads the whole stored document once and walks the
 * chapters/sections inside the overlay.
 */
export default function PublicationReader({ slug, title, startNumber = null, onClose }) {
  const [publication, setPublication] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [requestedNumber, setRequestedNumber] = useState(startNumber ?? null)
  const scrollRef = useRef(null)

  /* Closing the reader returns focus to the button / chapter that opened it. */
  useReturnFocus()

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!slug) {
        setStatus('error')
        return
      }

      setStatus('loading')

      try {
        const res = await fetch(`${API_BASE}/api/publications/${encodeURIComponent(slug)}/reader`, {
          headers: { Accept: 'application/json' },
        })
        if (!res.ok) throw new Error(`API error: ${res.status}`)
        const data = await res.json()
        if (cancelled) return
        setPublication(data?.publication ?? null)
        setStatus(data?.publication ? 'ready' : 'error')
      } catch {
        if (!cancelled) setStatus('error')
      }
    })()

    return () => { cancelled = true }
  }, [slug])

  const units = useMemo(() => buildUnits(publication), [publication])

  /* The open chapter: the reader's own choice while still valid, otherwise the
     requested start, otherwise the first unit. Derived during render so the
     content is correct from the first paint. */
  const activeNumber = useMemo(() => {
    if (units.length === 0) return requestedNumber
    if (requestedNumber != null && units.some((unit) => unit.number === requestedNumber)) return requestedNumber
    if (startNumber != null && units.some((unit) => unit.number === startNumber)) return startNumber
    return units[0].number
  }, [units, requestedNumber, startNumber])

  // Lock background scroll and close on Escape while the reader is open.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const index = units.findIndex((unit) => unit.number === activeNumber)
  const current = index >= 0 ? units[index] : units[0]
  const previous = index > 0 ? units[index - 1] : null
  const next = index >= 0 && index < units.length - 1 ? units[index + 1] : null

  const goTo = (unit) => {
    if (!unit) return
    setRequestedNumber(unit.number)
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const label = unitLabel(publication?.type, current?.number)

  return (
    <div className="pub-reader" role="dialog" aria-modal="true" aria-label={`${title} reader`}>
      <header className="pub-reader__bar">
        <button type="button" className="pub-reader__back" onClick={onClose}>← Back</button>
        <div className="pub-reader__bar-meta">
          <span className="pub-reader__bar-title">{title}</span>
          {label && <span className="pub-reader__bar-chapter">{label}</span>}
        </div>
      </header>

      <div className="pub-reader__scroll" ref={scrollRef}>
        {status === 'loading' && (
          <p className="pub-reader__state" role="status">Loading the text…</p>
        )}
        {status === 'error' && (
          <p className="pub-reader__state pub-reader__state--error" role="status">This publication’s text is unavailable right now.</p>
        )}
        {status === 'ready' && !current && (
          <p className="pub-reader__state" role="status">There is no content to show yet.</p>
        )}

        {status === 'ready' && current && (
          <article className="pub-reader__article">
            <header className="pub-reader__header">
              {label && <span className="pub-reader__eyebrow">{label}</span>}
              <h1 className="pub-reader__title">{current.title}</h1>
            </header>

            <div className="pub-reader__ornament" aria-hidden="true">
              <span /> <b>✦</b> <span />
            </div>

            <div className="pub-reader__content">
              {current.lines ? (
                <RichLines
                  lines={current.lines}
                  lineClassName="pub-reader__line"
                  breakClassName="pub-reader__stanza"
                />
              ) : (
                <RichBlocks
                  blocks={current.blocks}
                  classNames={
                    current.splitParagraphs
                      ? {
                          paragraph: 'pub-reader__line',
                          heading: 'pub-reader__heading',
                          blockquote: 'pub-reader__quote',
                        }
                      : {
                          heading: 'pub-reader__heading',
                          blockquote: 'pub-reader__quote',
                          paragraph: 'pub-reader__paragraph',
                        }
                  }
                  splitParagraphs={current.splitParagraphs}
                  breakClassName="pub-reader__stanza"
                />
              )}
            </div>

            {units.length > 1 && (
              <nav className="pub-reader__nav" aria-label="Chapter navigation">
                <button
                  type="button"
                  className="pub-reader__nav-btn"
                  onClick={() => goTo(previous)}
                  disabled={!previous}
                >
                  <small>Previous</small>
                  <strong>{previous ? previous.title : 'Beginning'}</strong>
                </button>
                <button
                  type="button"
                  className="pub-reader__nav-btn pub-reader__nav-btn--next"
                  onClick={() => goTo(next)}
                  disabled={!next}
                >
                  <small>{next ? 'Next' : 'End'}</small>
                  <strong>{next ? next.title : 'You reached the end'}</strong>
                </button>
              </nav>
            )}
          </article>
        )}
      </div>
    </div>
  )
}
