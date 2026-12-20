import { useCallback, useEffect, useRef, useState } from 'react'

import PublicationContentEditor from './PublicationContentEditor'
import PublicationContentEditorModal from './PublicationContentEditorModal'
import PublicationContentPreview from './PublicationContentPreview'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import {
  createPublicationSection,
  deletePublicationSection,
  listPublicationSections,
  updatePublicationSection,
} from '../../lib/adminApi'

/**
 * Chapter (novel) / section (article) manager.
 *
 * Lists every chapter / section of the selected publication and lets the admin
 * add, edit and delete them. Each one has a title (`title`), a number
 * (`position`) and its own document — written in the Plate editor or imported
 * from a .docx / .pdf file, exactly like a publication's content. The documents
 * are stored in the private bucket under a numbered key (`chapters/chapter-1/…`
 * for novels, `sections/section-1/…` for articles).
 *
 * A chapter / section can be created with its document, but the document is
 * changed later only through an explicit “Update content” action, so editing the
 * title, number or status never overwrites the stored content.
 */
export default function AdminPublicationSections({ publication }) {
  const sectionType = publication.type === 'novel' ? 'chapter' : 'section'
  const Noun = sectionType === 'chapter' ? 'Chapter' : 'Section'
  const noun = sectionType
  const plural = sectionType === 'chapter' ? 'Chapters' : 'Sections'

  const [sections, setSections] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [editingId, setEditingId] = useState('new')
  const [form, setForm] = useState({ title: '', position: '', status: 'draft' })

  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const [confirmTarget, setConfirmTarget] = useState(null)
  const [previewTarget, setPreviewTarget] = useState(null)
  const [contentTarget, setContentTarget] = useState(null)

  const editorRef = useRef(null)
  /* Where the author was when the delete confirmation opened. */
  const confirmOriginRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listPublicationSections(publication.id)
      setSections(data?.sections ?? [])
    } catch (err) {
      setLoadError(err?.message ?? `Could not load ${plural.toLowerCase()}.`)
    } finally {
      setLoading(false)
    }
  }, [publication.id, plural])

  /* Defer the loader so its state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])

  /* Start fresh whenever a different publication is selected. */
  const [prevPublicationId, setPrevPublicationId] = useState(publication.id)
  if (prevPublicationId !== publication.id) {
    setPrevPublicationId(publication.id)
    setEditingId('new')
    setForm({ title: '', position: '', status: 'draft' })
    setStatus(null)
    setConfirmTarget(null)
    setPreviewTarget(null)
    setContentTarget(null)
  }

  /* The editor's imperative handle can only be reset outside of render. */
  useEffect(() => {
    editorRef.current?.clear()
  }, [publication.id])

  /* Close the delete confirmation with Escape. */
  useEffect(() => {
    if (!confirmTarget) return undefined
    function onKey(event) {
      if (event.key === 'Escape') setConfirmTarget(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmTarget])

  /* Once the confirmation closes, focus returns to the Delete button that opened it. */
  useEffect(() => {
    if (confirmTarget) return
    const origin = confirmOriginRef.current
    if (!origin) return
    confirmOriginRef.current = null
    restoreOrigin(origin)
  }, [confirmTarget])

  const nextPosition = sections.reduce((max, section) => Math.max(max, section.position), 0) + 1

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function startNew() {
    setEditingId('new')
    setForm({ title: '', position: '', status: 'draft' })
    setStatus(null)
    editorRef.current?.clear()
  }

  function openSection(section) {
    setEditingId(section.id)
    setForm({ title: section.title, position: String(section.position), status: section.status })
    setStatus(null)
  }

  /* Remember where the Delete button was before the confirmation opens. */
  function requestDelete(section) {
    confirmOriginRef.current = captureOrigin()
    setConfirmTarget(section)
  }

  async function handleSave(event) {
    event.preventDefault()
    if (!form.title.trim()) {
      setStatus({ type: 'error', message: `Enter a ${noun} title.` })
      return
    }

    const payload = {
      title: form.title.trim(),
      status: form.status,
    }
    if (form.position !== '') payload.position = Number(form.position)
    /* Only a brand-new chapter / section carries its document here. Replacing
       the document of an existing one goes through the “Update content” action. */
    if (editingId === 'new') payload.content = editorRef.current?.getValue()

    setBusy(true)
    setStatus(null)
    try {
      if (editingId === 'new') {
        const data = await createPublicationSection(publication.id, payload)
        const saved = data?.section
        await load()
        if (saved) {
          setEditingId(saved.id)
          setForm({ title: saved.title, position: String(saved.position), status: saved.status })
        }
        setStatus({ type: 'ok', message: `${Noun} saved.` })
      } else {
        const data = await updatePublicationSection(publication.id, editingId, payload)
        const saved = data?.section
        await load()
        if (saved) setForm({ title: saved.title, position: String(saved.position), status: saved.status })
        setStatus({ type: 'ok', message: `${Noun} updated.` })
      }
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? `Could not save the ${noun}.` })
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    const target = confirmTarget
    if (!target) return
    setBusy(true)
    setStatus(null)
    try {
      await deletePublicationSection(publication.id, target.id)
      setSections((prev) => prev.filter((section) => section.id !== target.id))
      if (editingId === target.id) startNew()
      setConfirmTarget(null)
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? `Could not delete the ${noun}.` })
      setConfirmTarget(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-panel">
      <h2 className="admin-panel__title">{plural} ({sections.length})</h2>
      <p className="admin-form__hint">
        Each {noun} has a title and a number. Write the text in the editor or import a
        <code> .docx </code> / <code>.pdf </code> file — the document is stored in the private bucket
        as <code>{sectionType === 'chapter' ? 'chapters/chapter-1/…' : 'sections/section-1/…'}</code>.
      </p>

      {loading && <div className="admin-status"><span className="admin-spinner" />Loading {plural.toLowerCase()}…</div>}
      {!loading && loadError && <div className="admin-status admin-status--error" role="alert">{loadError}</div>}
      {!loading && !loadError && sections.length === 0 && (
        <p className="admin-empty">No {plural.toLowerCase()} yet.</p>
      )}

      {!loading && !loadError && sections.length > 0 && (
        <ul className="admin-section-list">
          {sections.map((section) => (
            <li key={section.id} className="admin-section-row">
              <button
                type="button"
                className={`admin-pub-item admin-pub-item--selectable${editingId === section.id ? ' is-active' : ''}`}
                onClick={() => openSection(section)}
              >
                <span className="admin-pub-item__top">
                  <span className="admin-pub-item__head">
                    <span className="admin-section-row__num">{section.position}</span>
                    <span className="admin-pub-item__title">{section.title}</span>
                  </span>
                  <span className={`admin-badge admin-badge--${section.status}`}>{section.status}</span>
                </span>
                {section.hasContent === false && (
                  <span className="admin-pub-item__meta"><span>no content</span></span>
                )}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--ghost admin-btn--sm"
                onClick={() => setPreviewTarget(section)}
                disabled={busy || !section.hasContent}
                title={section.hasContent ? undefined : 'No content yet'}
              >
                View
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--ghost admin-btn--sm"
                onClick={() => setContentTarget(section)}
                disabled={busy}
              >
                Update content
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--danger admin-btn--sm"
                onClick={() => requestDelete(section)}
                disabled={busy}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="admin-section-editor" onSubmit={handleSave}>
        <div className="admin-form-actions admin-section-editor__head">
          <h3 className="admin-panel__title admin-section-editor__title">
            {editingId === 'new' ? `New ${noun}` : `Edit ${noun} ${form.position || ''}`.trim()}
          </h3>
          {editingId !== 'new' && (
            <button className="admin-btn admin-btn--ghost" type="button" onClick={startNew} disabled={busy}>
              + New {noun}
            </button>
          )}
        </div>

        <div className="admin-form__body">
          <div className="admin-form-grid">
            <label className="admin-field">
              <span className="admin-field__label">Title</span>
              <input
                className="admin-input"
                type="text"
                maxLength={255}
                value={form.title}
                placeholder={`${Noun} title`}
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span className="admin-field__label">{Noun} number</span>
              <input
                className="admin-input"
                type="number"
                min="1"
                value={form.position}
                placeholder={`e.g. ${nextPosition}`}
                onChange={(e) => update('position', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span className="admin-field__label">Status</span>
              <select className="admin-select" value={form.status} onChange={(e) => update('status', e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </label>
          </div>

          {editingId === 'new' ? (
            <PublicationContentEditor
              ref={editorRef}
              label={`${Noun} content`}
              placeholder={`Write ${noun} ${form.position || nextPosition} here, or import a file above…`}
            />
          ) : (
            <p className="admin-form__hint">
              Changing the title, number or status keeps the stored document. Use “Update content”
              on this {noun} to replace its text.
            </p>
          )}

          {status && (
            <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          )}

          <div className="admin-form-actions">
            <button className="admin-btn admin-btn--primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : `Save ${noun}`}
            </button>
            {editingId !== 'new' && (
              <button className="admin-btn admin-btn--ghost" type="button" onClick={startNew} disabled={busy}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      {confirmTarget && (
        <div
          className="admin-modal"
          role="presentation"
          onClick={() => { if (!busy) setConfirmTarget(null) }}
        >
          <div
            className="admin-modal__card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-delete-section-title"
            aria-describedby="admin-delete-section-text"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="admin-modal__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 7h16" />
                <path d="M10 11v6M14 11v6" />
                <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
                <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
              </svg>
            </span>

            <h3 className="admin-modal__title" id="admin-delete-section-title">
              Delete this {noun}?
            </h3>
            <p className="admin-modal__text" id="admin-delete-section-text">
              {Noun} {confirmTarget.position} — <strong>{confirmTarget.title}</strong> will be
              permanently removed, along with its content. This action cannot be undone.
            </p>

            <div className="admin-modal__actions">
              <button
                className="admin-btn admin-btn--ghost"
                type="button"
                onClick={() => setConfirmTarget(null)}
                disabled={busy}
                autoFocus
              >
                Cancel
              </button>
              <button
                className="admin-btn admin-btn--danger-solid"
                type="button"
                onClick={confirmDelete}
                disabled={busy}
              >
                {busy ? 'Deleting…' : `Delete ${noun}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {previewTarget && (
        <PublicationContentPreview
          publicationId={publication.id}
          sectionId={previewTarget.id}
          heading={`${Noun} ${previewTarget.position} — ${previewTarget.title}`}
          onClose={() => setPreviewTarget(null)}
        />
      )}

      {contentTarget && (
        <PublicationContentEditorModal
          publicationId={publication.id}
          sectionId={contentTarget.id}
          heading={`${Noun} ${contentTarget.position} — update content`}
          hasContent={contentTarget.hasContent}
          onSaved={() => load()}
          onClose={() => setContentTarget(null)}
        />
      )}
    </div>
  )
}
