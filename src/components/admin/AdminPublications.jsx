import { useCallback, useEffect, useRef, useState } from 'react'

import PublicationContentEditor from './PublicationContentEditor'
import { createPublication, listGenres, listPublications, listTags, uploadPublicationCover } from '../../lib/adminApi'

const TYPES = [
  { value: 'story', label: 'Story' },
  { value: 'poem', label: 'Poem' },
  { value: 'novel', label: 'Novel' },
  { value: 'article', label: 'Article' },
]

const LANGUAGES = [
  { value: 'english', label: 'English' },
  { value: 'bengali', label: 'Bengali' },
]

/* Work status is mandatory for novels. */
const WORK_STATUSES = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
]

/* Poem length and article format — values mirror the DB constraints. */
const LENGTHS = [
  { value: 'short', label: 'Short' },
  { value: 'long', label: 'Long' },
]

const FORMATS = [
  { value: 'critique', label: 'Critique' },
  { value: 'essay', label: 'Essay' },
  { value: 'memoir', label: 'Memoir' },
  { value: 'interview', label: 'Interview' },
]

/* Story reading-time buckets — values mirror the DB constraint. */
const READING_TIMES = [
  { value: 'within_5_min', label: 'Within 5 min' },
  { value: '5_to_10_min', label: '5-10 min' },
  { value: '10_to_15_min', label: '10-15 min' },
  { value: 'over_15_min', label: 'Over 15 min' },
]

const EMPTY_FORM = {
  type: '',
  title: '',
  language: 'english',
  excerpt: '',
  description: '',
  publicationYear: '',
  status: 'draft',
  workStatus: '',
  poemLength: '',
  format: '',
  readingTimeMinutes: '',
}

/**
 * "Publications" section — author a poem / story / novel / article.
 *
 * The author picks the type and language, then any number of genres (skipped for
 * poems) and tags, and may upload a cover image. The document is either typed
 * directly into the Plate editor or imported from a .docx / .pdf file. On save
 * the Plate JSON is POSTed to Express, which serialises it, uploads it to the
 * `literary-private-content` bucket and stores only the Tigris object key
 * against the publication row. Genres/tags and the cover media are linked via
 * publication_genres / publication_tags and publications.cover_media_id.
 *
 * Novels (chapters) and articles (sections) don't use this single content
 * editor — their documents are managed per chapter / section elsewhere.
 */
export default function AdminPublications({ onEditPublication }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [tags, setTags] = useState([])
  const [tagDraft, setTagDraft] = useState('')
  const [selectedGenres, setSelectedGenres] = useState([])
  const [genreDraft, setGenreDraft] = useState('')

  const [genres, setGenres] = useState([])
  const [tagLibrary, setTagLibrary] = useState([])

  const [coverFile, setCoverFile] = useState(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState(null)
  const [coverStatus, setCoverStatus] = useState(null)

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const coverRef = useRef(null)
  const contentRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await listPublications({ limit: 5 })
      setItems(data?.publications ?? [])
    } catch (err) {
      setLoadError(err?.message ?? 'Could not load publications.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTaxonomy = useCallback(async () => {
    try {
      const [genreData, tagData] = await Promise.all([listGenres(), listTags()])
      setGenres(genreData?.genres ?? [])
      setTagLibrary(tagData?.tags ?? [])
    } catch {
      /* Non-fatal: the author can still type a genre / tag by hand. */
    }
  }, [])

  /* Defer the loaders so their state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])
  useEffect(() => { Promise.resolve().then(loadTaxonomy) }, [loadTaxonomy])

  /* Free the local preview object URL whenever it changes or the form unmounts. */
  useEffect(() => {
    return () => { if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl) }
  }, [coverPreviewUrl])

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  /* Poems don't carry genres or tags — switching to poem clears both. */
  function handleTypeChange(value) {
    setForm((prev) => ({ ...prev, type: value }))
    if (value === 'poem') {
      setSelectedGenres([])
      setTags([])
      setTagDraft('')
    }
  }

  function addTag(name) {
    const clean = name.trim()
    if (!clean) return
    setTags((prev) => (prev.some((tag) => tag.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]))
    setTagDraft('')
  }

  function removeTag(name) {
    setTags((prev) => prev.filter((tag) => tag !== name))
  }

  function handleTagKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(tagDraft)
    } else if (event.key === 'Backspace' && !tagDraft && tags.length) {
      removeTag(tags[tags.length - 1])
    }
  }

  function addGenre(name) {
    const clean = name.trim()
    if (!clean) return
    setSelectedGenres((prev) => (prev.some((genre) => genre.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]))
    setGenreDraft('')
  }

  function removeGenre(name) {
    setSelectedGenres((prev) => prev.filter((genre) => genre !== name))
  }

  function handleGenreKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addGenre(genreDraft)
    } else if (event.key === 'Backspace' && !genreDraft && selectedGenres.length) {
      removeGenre(selectedGenres[selectedGenres.length - 1])
    }
  }

  /*
   * The cover is only held locally here — nothing is uploaded to the public
   * bucket until the form is submitted, so changing or discarding the selected
   * image never leaves an orphaned object behind.
   */
  function handleCoverFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setCoverFile(file)
    setCoverPreviewUrl(URL.createObjectURL(file))
    setCoverStatus({ type: 'info', message: `“${file.name}” selected — it uploads when you save.` })
  }

  function removeCover() {
    setCoverFile(null)
    setCoverPreviewUrl(null)
    setCoverStatus(null)
  }

  /* Novels (chapters) and articles (sections) don't use the single content editor. */
  const showContent = form.type !== 'novel' && form.type !== 'article'

  function handleClear() {
    contentRef.current?.clear()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.type) {
      setStatus({ type: 'error', message: 'Choose a publication type.' })
      return
    }
    if (!form.title.trim()) {
      setStatus({ type: 'error', message: 'Enter a title.' })
      return
    }
    const needsWorkStatus = form.type === 'novel'
    if (needsWorkStatus && !form.workStatus) {
      setStatus({ type: 'error', message: 'Select a work status (ongoing or completed).' })
      return
    }
    if (form.type === 'article' && !form.format) {
      setStatus({ type: 'error', message: 'Select a format.' })
      return
    }
    if (form.type === 'story' && !form.readingTimeMinutes) {
      setStatus({ type: 'error', message: 'Select a reading time.' })
      return
    }

    setBusy(true)
    setStatus(null)
    try {
      /* Upload the chosen cover now — the only moment anything reaches the bucket. */
      let coverMediaId = null
      if (coverFile) {
        const uploaded = await uploadPublicationCover(coverFile)
        coverMediaId = uploaded?.media?.id ?? null
        if (!coverMediaId) throw new Error('The cover upload did not return an image.')
      }

      const data = await createPublication({
        type: form.type,
        title: form.title.trim(),
        language: form.language,
        genres: form.type === 'poem' ? [] : selectedGenres,
        tags: form.type === 'poem' ? [] : tags,
        excerpt: form.type === 'article' ? null : form.excerpt.trim() || null,
        description: form.description.trim() || null,
        publicationYear: form.publicationYear === '' ? null : form.publicationYear,
        status: form.status,
        coverMediaId,
        workStatus: needsWorkStatus ? form.workStatus : undefined,
        poemLength: form.type === 'poem' ? form.poemLength || undefined : undefined,
        format: form.type === 'article' ? form.format : undefined,
        readingTimeMinutes: form.type === 'story' ? form.readingTimeMinutes : undefined,
        content: showContent ? contentRef.current?.getValue() : undefined,
      })
      const saved = data?.publication
      setStatus({ type: 'ok', message: `Saved “${saved?.title ?? form.title}” as ${saved?.status ?? form.status}.` })
      setForm(EMPTY_FORM)
      setTags([])
      setTagDraft('')
      setSelectedGenres([])
      setGenreDraft('')
      removeCover()
      handleClear()
      await load()
      await loadTaxonomy()
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not save the publication.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-pubs">
      <div className="admin-pubs__col">
        <form className="admin-panel" onSubmit={handleSubmit}>
          <h2 className="admin-panel__title">New publication</h2>
          <p className="admin-form__hint">
            Pick the type, genre, tags and language, then write in the editor or import a
            <code> .docx </code> / <code>.pdf </code> file. The document is saved as Plate JSON in the
            private bucket and only its object key is stored with the publication.
          </p>

          <div className="admin-form__body">
            <div className="admin-form-grid">
              <label className="admin-field">
                <span className="admin-field__label">Type</span>
                <select className="admin-select" value={form.type} onChange={(e) => handleTypeChange(e.target.value)}>
                  <option value="">Select type…</option>
                  {TYPES.map((type) => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </label>

              <label className="admin-field">
                <span className="admin-field__label">Language</span>
                <select className="admin-select" value={form.language} onChange={(e) => update('language', e.target.value)}>
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value}>{language.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="admin-field">
              <span className="admin-field__label">Title</span>
              <input
                className="admin-input"
                type="text"
                value={form.title}
                maxLength={255}
                placeholder="Title of the work"
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span className="admin-field__label">Publication year</span>
              <input
                className="admin-input"
                type="number"
                min="1"
                max="9999"
                value={form.publicationYear}
                placeholder="e.g. 2026"
                onChange={(e) => update('publicationYear', e.target.value)}
              />
            </label>

            {form.type === 'novel' && (
              <label className="admin-field">
                <span className="admin-field__label">Work status</span>
                <select
                  className="admin-select"
                  value={form.workStatus}
                  required
                  onChange={(e) => update('workStatus', e.target.value)}
                >
                  <option value="">Select status</option>
                  {WORK_STATUSES.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}

            {form.type === 'article' && (
              <label className="admin-field">
                <span className="admin-field__label">Format</span>
                <select
                  className="admin-select"
                  value={form.format}
                  required
                  onChange={(e) => update('format', e.target.value)}
                >
                  <option value="">Select format</option>
                  {FORMATS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}

            {form.type === 'story' && (
              <label className="admin-field">
                <span className="admin-field__label">Reading time</span>
                <select
                  className="admin-select"
                  value={form.readingTimeMinutes}
                  required
                  onChange={(e) => update('readingTimeMinutes', e.target.value)}
                >
                  <option value="">Select reading time</option>
                  {READING_TIMES.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}

            {form.type === 'poem' ? (
              <>
                <p className="admin-form__hint">
                  Poems are organised by collection, so they don’t use genres or tags.
                </p>
                <label className="admin-field">
                  <span className="admin-field__label">Length</span>
                  <select
                    className="admin-select"
                    value={form.poemLength}
                    onChange={(e) => update('poemLength', e.target.value)}
                  >
                    <option value="">Select length</option>
                    {LENGTHS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <div className="admin-field">
                  <span className="admin-field__label">Genres</span>
                  <div className="admin-chip-input">
                    {selectedGenres.map((genre) => (
                      <span key={genre} className="admin-chip">
                        {genre}
                        <button type="button" aria-label={`Remove ${genre}`} onClick={() => removeGenre(genre)}>×</button>
                      </span>
                    ))}
                    <input
                      className="admin-chip-input__field"
                      type="text"
                      value={genreDraft}
                      placeholder={selectedGenres.length ? '' : 'Type a genre and press Enter'}
                      onChange={(e) => setGenreDraft(e.target.value)}
                      onKeyDown={handleGenreKeyDown}
                      onBlur={() => addGenre(genreDraft)}
                    />
                  </div>
                  {genres.length > 0 && (
                    <div className="admin-suggest">
                      <span className="admin-suggest__label">Existing:</span>
                      {genres.slice(0, 14).map((genre) => (
                        <button
                          key={genre.id}
                          type="button"
                          className="admin-suggest__item"
                          onClick={() => addGenre(genre.name)}
                        >
                          {genre.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="admin-field">
                  <span className="admin-field__label">Tags</span>
                  <div className="admin-chip-input">
                    {tags.map((tag) => (
                      <span key={tag} className="admin-chip">
                        {tag}
                        <button type="button" aria-label={`Remove ${tag}`} onClick={() => removeTag(tag)}>×</button>
                      </span>
                    ))}
                    <input
                      className="admin-chip-input__field"
                      type="text"
                      value={tagDraft}
                      placeholder={tags.length ? '' : 'Type a tag and press Enter'}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      onBlur={() => addTag(tagDraft)}
                    />
                  </div>
                  {tagLibrary.length > 0 && (
                    <div className="admin-suggest">
                      <span className="admin-suggest__label">Existing:</span>
                      {tagLibrary.slice(0, 14).map((tag) => (
                        <button
                          key={tag.id}
                          type="button"
                          className="admin-suggest__item"
                          onClick={() => addTag(tag.name)}
                        >
                          {tag.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {form.type !== 'article' && (
              <label className="admin-field">
                <span className="admin-field__label">Excerpt</span>
                <textarea
                  className="admin-textarea"
                  rows={2}
                  maxLength={2000}
                  value={form.excerpt}
                  placeholder="A short summary shown in listings (optional)"
                  onChange={(e) => update('excerpt', e.target.value)}
                />
              </label>
            )}

            <label className="admin-field">
              <span className="admin-field__label">Description</span>
              <textarea
                className="admin-textarea"
                rows={5}
                maxLength={20000}
                value={form.description}
                placeholder="Full description of the work (optional)"
                onChange={(e) => update('description', e.target.value)}
              />
            </label>

            <div className="admin-field">
              <span className="admin-field__label">Cover image</span>
              <div className="admin-inline">
                <button
                  className="admin-btn admin-btn--ghost"
                  type="button"
                  onClick={() => coverRef.current?.click()}
                  disabled={busy}
                >
                  {coverFile ? 'Change cover' : 'Choose image'}
                </button>
                {coverFile && (
                  <button className="admin-btn admin-btn--ghost" type="button" onClick={removeCover} disabled={busy}>
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={coverRef}
                className="admin-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/tiff"
                onChange={handleCoverFile}
              />
              {coverStatus && (
                <p
                  className={`admin-alert admin-alert--${coverStatus.type === 'error' ? 'error' : coverStatus.type === 'ok' ? 'ok' : 'info'}`}
                  role={coverStatus.type === 'error' ? 'alert' : 'status'}
                >
                  {coverStatus.message}
                </p>
              )}
              {coverPreviewUrl && (
                <img className="admin-cover-preview" src={coverPreviewUrl} alt="Selected cover" />
              )}
            </div>

            <label className="admin-field">
              <span className="admin-field__label">Status</span>
              <select className="admin-select" value={form.status} onChange={(e) => update('status', e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </label>

            {showContent ? (
              <PublicationContentEditor
                ref={contentRef}
                label="Content"
                placeholder="Write your work here, or import a file above…"
              />
            ) : (
              <p className="admin-form__hint">
                Novels and articles are built from chapters / sections, so there’s no single content
                block here. Add them from the Novels / Articles area after saving. The rest of the
                details are saved as usual.
              </p>
            )}

            {status && (
              <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
                {status.message}
              </p>
            )}

            <button className="admin-btn admin-btn--primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save publication'}
            </button>
          </div>
        </form>
      </div>

      <div className="admin-pubs__col">
        <div className="admin-panel">
          <h2 className="admin-panel__title">Recent publications ({items.length})</h2>

          {loading && <div className="admin-status"><span className="admin-spinner" />Loading publications…</div>}
          {!loading && loadError && <div className="admin-status admin-status--error" role="alert">{loadError}</div>}
          {!loading && !loadError && items.length === 0 && (
            <p className="admin-empty">No publications yet. Create the first one on the left.</p>
          )}

          {!loading && !loadError && items.length > 0 && (
            <ul className="admin-pub-list">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="admin-pub-item admin-pub-item--selectable"
                    onClick={() => onEditPublication?.(item)}
                  >
                    <span className="admin-pub-item__top">
                      <span className="admin-pub-item__head">
                        {item.coverImage && (
                          <img className="admin-pub-item__thumb" src={item.coverImage} alt="" loading="lazy" />
                        )}
                        <span className="admin-pub-item__title">{item.title}</span>
                      </span>
                      <span className={`admin-badge admin-badge--${item.status}`}>{item.status}</span>
                    </span>
                    <span className="admin-pub-item__meta">
                      <span>{item.type}</span>
                      <span>·</span>
                      <span>{item.language}</span>
                      {item.genres?.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{item.genres.map((genre) => genre.name).join(', ')}</span>
                        </>
                      )}
                      {item.hasContent === false && (<><span>·</span><span>no content</span></>)}
                    </span>
                    {item.tags?.length > 0 && (
                      <span className="admin-suggest">
                        {item.tags.map((tag) => (
                          <span key={tag.id} className="admin-chip admin-chip--static">{tag.name}</span>
                        ))}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
