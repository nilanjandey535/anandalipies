import { useEffect, useRef, useState } from 'react'

import PublicationContentEditor from './PublicationContentEditor'
import {
  fetchPublicationContent,
  fetchPublicationSectionContent,
  updatePublication,
  updatePublicationSection,
} from '../../lib/adminApi'
import { useReturnFocus } from '../../hooks/useReturnFocus'

/**
 * Content-only update modal.
 *
 * Lets the admin replace the document of a publication (poem / story) or of a
 * single chapter / section, *without* touching any of its other fields. Pass
 * `sectionId` to edit one chapter / section; omit it to edit the publication's
 * own content.
 *
 * Saving sends only `{ content }`, so the server overwrites the stored object
 * and removes the previous one from the private bucket — the title, number,
 * status and cover of the record are left untouched.
 */
export default function PublicationContentEditorModal({
  publicationId,
  sectionId = null,
  heading,
  hasContent = false,
  onSaved,
  onClose,
}) {
  const [nodes, setNodes] = useState(null)
  const [loading, setLoading] = useState(Boolean(hasContent))
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)

  const editorRef = useRef(null)

  /* Closing the editor returns focus to the button that opened it. */
  useReturnFocus()

  /* Load the current document so the editor opens with it preloaded. */
  useEffect(() => {
    if (!hasContent) return undefined
    let active = true

    const request = sectionId
      ? fetchPublicationSectionContent(publicationId, sectionId)
      : fetchPublicationContent(publicationId)

    request
      .then((data) => {
        if (active && Array.isArray(data?.content) && data.content.length) setNodes(data.content)
      })
      .catch((err) => {
        if (active) setStatus({ type: 'error', message: err?.message ?? 'Could not load the content.' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [publicationId, sectionId, hasContent])

  /* Close on Escape unless a save is in flight. */
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function handleSave() {
    const content = editorRef.current?.getValue()
    if (!Array.isArray(content) || !content.length) {
      setStatus({ type: 'error', message: 'There is nothing to save yet.' })
      return
    }

    setBusy(true)
    setStatus(null)
    try {
      if (sectionId) await updatePublicationSection(publicationId, sectionId, { content })
      else await updatePublication(publicationId, { content })
      onSaved?.()
      onClose()
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not save the content.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-modal" role="presentation" onClick={() => { if (!busy) onClose() }}>
      <div
        className="admin-modal__card admin-modal__card--wide"
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="admin-preview__head">
          <h3 className="admin-modal__title">{heading}</h3>
          <button className="admin-btn admin-btn--ghost" type="button" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>

        <div className="admin-preview__body">
          {loading ? (
            <div className="admin-status"><span className="admin-spinner" />Loading content…</div>
          ) : (
            <PublicationContentEditor
              ref={editorRef}
              label="Content"
              placeholder="Write here, or import a .docx / .pdf above…"
              initialValue={nodes ?? undefined}
            />
          )}

          {status && (
            <p
              className={`admin-alert admin-alert--${status.type === 'error' ? 'error' : status.type === 'ok' ? 'ok' : 'info'}`}
              role={status.type === 'error' ? 'alert' : 'status'}
            >
              {status.message}
            </p>
          )}
        </div>

        <div className="admin-modal__actions">
          <button className="admin-btn admin-btn--ghost" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="admin-btn admin-btn--primary"
            type="button"
            onClick={handleSave}
            disabled={busy || loading}
          >
            {busy ? 'Saving…' : 'Save content'}
          </button>
        </div>
      </div>
    </div>
  )
}
