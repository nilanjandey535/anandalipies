import { useEffect, useState } from 'react'

import PublicationContentEditor from './PublicationContentEditor'
import { fetchPublicationContent, fetchPublicationSectionContent } from '../../lib/adminApi'
import { useReturnFocus } from '../../hooks/useReturnFocus'

/**
 * Read-only content preview.
 *
 * Fetches a stored Plate document and shows it in a centred modal without any
 * editing controls. Pass `sectionId` to read one chapter / section, or omit it
 * to read the publication's own content (a story or poem).
 *
 * The plate editor is only mounted once the content has loaded so it can take
 * the fetched value as its initial value.
 */
export default function PublicationContentPreview({ publicationId, sectionId = null, heading, onClose }) {
  const [nodes, setNodes] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  /* Closing the preview returns focus to the button that opened it. */
  useReturnFocus()

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setError(null)
      setNodes(null)

      try {
        const request = sectionId
          ? fetchPublicationSectionContent(publicationId, sectionId)
          : fetchPublicationContent(publicationId)
        const data = await request
        if (!active) return
        setNodes(Array.isArray(data?.content) ? data.content : null)
      } catch (err) {
        if (active) setError(err?.message ?? 'Could not load the content.')
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => { active = false }
  }, [publicationId, sectionId])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="admin-modal" role="presentation" onClick={onClose}>
      <div
        className="admin-modal__card admin-modal__card--wide"
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="admin-preview__head">
          <h3 className="admin-modal__title">{heading}</h3>
          <button className="admin-btn admin-btn--ghost" type="button" onClick={onClose} autoFocus>
            Close
          </button>
        </div>

        {loading && <div className="admin-status"><span className="admin-spinner" />Loading content…</div>}
        {!loading && error && <div className="admin-status admin-status--error" role="alert">{error}</div>}
        {!loading && !error && !nodes && (
          <p className="admin-empty">There is no content to show yet.</p>
        )}
        {!loading && !error && nodes && (
          <div className="admin-preview__body">
            <PublicationContentEditor readOnly initialValue={nodes} />
          </div>
        )}
      </div>
    </div>
  )
}
