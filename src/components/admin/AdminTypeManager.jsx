import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import AdminPublicationSections from './AdminPublicationSections'
import PublicationContentEditorModal from './PublicationContentEditorModal'
import PublicationContentPreview from './PublicationContentPreview'
import { captureOrigin, restoreOrigin } from '../../hooks/useReturnFocus'
import {
  deletePublication,
  listGenres,
  listPublicationCharacters,
  listPublications,
  listTags,
  savePublicationCharacters,
  updatePublication,
  uploadPublicationCover,
} from '../../lib/adminApi'

const LANGUAGES = [
  { value: 'english', label: 'English' },
  { value: 'bengali', label: 'Bengali' },
]

const STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

/* Work status is mandatory for novels. */
const WORK_STATUSES = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
]

/* Article format — values match the publications_article_format_check constraint. */
const FORMATS = [
  { value: 'critique', label: 'Critique' },
  { value: 'essay', label: 'Essay' },
  { value: 'memoir', label: 'Memoir' },
  { value: 'interview', label: 'Interview' },
]

/* Story reading time — values match the publications_reading_time_check constraint. */
const READING_TIMES = [
  { value: 'within_5_min', label: 'Within 5 min' },
  { value: '5_to_10_min', label: '5-10 min' },
  { value: '10_to_15_min', label: '10-15 min' },
  { value: 'over_15_min', label: 'Over 15 min' },
]

const TYPE_LABELS = { poem: 'Poem', story: 'Story', novel: 'Novel', article: 'Article' }
const TYPE_PLURAL = { poem: 'Poems', story: 'Stories', novel: 'Novels', article: 'Articles' }

/* Stories and novels can carry a cast of characters. */
const CHARACTER_TYPES = new Set(['story', 'novel'])

/* Poems and stories hold their document directly (novels / articles use sections). */
const CONTENT_TYPES = new Set(['poem', 'story'])

/* Poems are organised by collection — no genres or tags. */
const usesGenres = (type) => type !== 'poem'

/* Cursor-based pagination: items loaded per request. */
const PAGE_SIZE = 6

/* At most six works of a type can be featured on the home page (poems are exempt). */
const FEATURED_LIMIT = 6

const EMPTY_FORM = {
  title: '',
  language: 'english',
  publicationYear: '',
  status: 'draft',
  featured: false,
  excerpt: '',
  description: '',
  collection: '',
  mood: '',
  poemLength: '',
  format: '',
  workStatus: '',
  readingTimeMinutes: '',
}

function formFromItem(item) {
  return {
    title: item.title ?? '',
    language: String(item.language ?? '').toLowerCase(),
    publicationYear: item.publicationYear ?? '',
    status: item.status ?? 'draft',
    featured: Boolean(item.featured),
    excerpt: item.excerpt ?? '',
    description: item.description ?? '',
    collection: item.collection ?? '',
    mood: item.mood ?? '',
    poemLength: item.poemLength ?? '',
    format: item.format ?? '',
    workStatus: item.workStatus ?? '',
    readingTimeMinutes: item.readingTimeMinutes ?? '',
  }
}

/**
 * Type-specific management area (Poem / Stories / Novels / Articles).
 *
 * Lists every publication of the given type and lets the admin edit its
 * details — title, descriptions, genres, tags, status and the per-type fields —
 * plus the cover image. Saving these details never touches the content.
 * Poems and stories additionally get an “Update content” button that opens the
 * shared Plate editor and replaces the stored document (novels and articles
 * manage their content through chapters / sections). Stories and novels also
 * expose their character cast, where both the character name and its
 * description are optional.
 */
export default function AdminTypeManager({ type, focusPublication, onFocusHandled, onViewReviews }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(null)

  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  /* How many works of this type are already featured (server-reported). */
  const [featuredCount, setFeaturedCount] = useState(0)
  const [featuredNotice, setFeaturedNotice] = useState(null)
  const [tags, setTags] = useState([])
  const [tagDraft, setTagDraft] = useState('')
  const [selectedGenres, setSelectedGenres] = useState([])
  const [genreDraft, setGenreDraft] = useState('')

  const [genres, setGenres] = useState([])
  const [tagLibrary, setTagLibrary] = useState([])

  const [newCoverFile, setNewCoverFile] = useState(null)
  const [newCoverUrl, setNewCoverUrl] = useState(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const [coverStatus, setCoverStatus] = useState(null)

  const [characters, setCharacters] = useState([])
  const [charLoading, setCharLoading] = useState(false)
  const [charBusy, setCharBusy] = useState(false)
  const [charStatus, setCharStatus] = useState(null)

  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [contentModalOpen, setContentModalOpen] = useState(false)

  const coverRef = useRef(null)
  const sentinelRef = useRef(null)

  /* Where the author was in the list when they opened the dedicated edit page,
     and which row opened it, so “Back to list” can return them there. */
  const listOriginRef = useRef(null)
  const openedItemIdRef = useRef(null)
  /* Where they were when a pop-up (delete confirmation) opened. */
  const modalOriginRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    setLoadMoreError(null)
    setCursor(null)
    setHasMore(false)
    try {
      const data = await listPublications({ type, limit: PAGE_SIZE })
      setItems(data?.publications ?? [])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
      setFeaturedCount(data?.featuredCount ?? 0)
    } catch (err) {
      setLoadError(err?.message ?? 'Could not load publications.')
    } finally {
      setLoading(false)
    }
  }, [type])

  /* Append the next page using the cursor so scrolling walks the whole list. */
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore || !cursor) return
    setLoadingMore(true)
    setLoadMoreError(null)
    try {
      const data = await listPublications({ type, limit: PAGE_SIZE, cursor })
      setItems((prev) => [...prev, ...(data?.publications ?? [])])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
    } catch (err) {
      setLoadMoreError(err?.message ?? 'Could not load more publications.')
    } finally {
      setLoadingMore(false)
    }
  }, [type, loading, loadingMore, hasMore, cursor])

  const loadTaxonomy = useCallback(async () => {
    try {
      const [genreData, tagData] = await Promise.all([listGenres(), listTags()])
      setGenres(genreData?.genres ?? [])
      setTagLibrary(tagData?.tags ?? [])
    } catch {
      /* Non-fatal: authors can still type values by hand. */
    }
  }, [])

  /* Clear the edited item / characters whenever the publication type changes. */
  const [prevType, setPrevType] = useState(type)
  if (prevType !== type) {
    setPrevType(type)
    setSelected(null)
    setCharacters([])
  }
  /* Defer the loaders so their state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])
  useEffect(() => { Promise.resolve().then(loadTaxonomy) }, [loadTaxonomy])

  /* Fetch the next page automatically as the sentinel scrolls into view. */
  useEffect(() => {
    if (loading || !hasMore) return undefined
    const node = sentinelRef.current
    if (!node) return undefined
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) loadMore() },
      { rootMargin: '200px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [loading, hasMore, loadMore])

  /* Free the local cover preview object URL once it is replaced or unmounted. */
  useEffect(() => {
    return () => { if (newCoverUrl) URL.revokeObjectURL(newCoverUrl) }
  }, [newCoverUrl])

  /* Close the delete confirmation with Escape. */
  useEffect(() => {
    if (!confirmOpen) return undefined
    function onKey(event) {
      if (event.key === 'Escape') setConfirmOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmOpen])

  const showCharacters = CHARACTER_TYPES.has(type)
  const showGenres = usesGenres(type)
  /* Featured picks are capped per type; poems can all be featured. */
  const hasFeaturedCap = type !== 'poem'
  /* Novels hold chapters; articles hold sections. */
  const showSections = type === 'novel' || type === 'article'
  /* Poems and stories carry their content directly (novels / articles use sections). */
  const showContent = CONTENT_TYPES.has(type)

  const languageOptions = useMemo(() => {
    const values = LANGUAGES.map((language) => language.value)
    if (form.language && !values.includes(form.language)) {
      return [...LANGUAGES, { value: form.language, label: form.language }]
    }
    return LANGUAGES
  }, [form.language])

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  /* Block turning on "Featured" once the type already has six works on the home
     page — the admin must unfeature one first. Poems are not capped, and a work
     that is already featured still counts itself, so re-checking it is fine. */
  function handleFeaturedToggle(checked) {
    if (checked && type !== 'poem' && !selected?.featured && featuredCount >= FEATURED_LIMIT) {
      setFeaturedNotice(
        `You can feature at most ${FEATURED_LIMIT} ${TYPE_PLURAL[type].toLowerCase()} on the home page. Unfeature one first.`
      )
      return
    }
    setFeaturedNotice(null)
    update('featured', checked)
  }

  const selectItem = useCallback(async (item) => {
    /* Remember where the list was, and which row opened the editor, so “Back to
       list” can put the author back on exactly that row. */
    listOriginRef.current = captureOrigin()
    openedItemIdRef.current = item.id
    window.scrollTo(0, 0)

    setSelected(item)
    setForm(formFromItem(item))
    setSelectedGenres((item.genres ?? []).map((genre) => genre.name))
    setTags((item.tags ?? []).map((tag) => tag.name))
    setGenreDraft('')
    setTagDraft('')
    setNewCoverFile(null)
    setNewCoverUrl(null)
    setCoverRemoved(false)
    setCoverStatus(null)
    setStatus(null)
    setFeaturedNotice(null)
    setCharStatus(null)
    setConfirmOpen(false)
    setPreviewOpen(false)
    setContentModalOpen(false)

    if (CHARACTER_TYPES.has(item.type)) {
      setCharLoading(true)
      setCharacters([])
      try {
        const data = await listPublicationCharacters(item.id)
        setCharacters(data?.characters ?? [])
      } catch {
        setCharacters([])
      } finally {
        setCharLoading(false)
      }
    } else {
      setCharacters([])
    }
  }, [])

  /* Select a publication handed over from the global search (runs after the
     reset effect above, so the focused work wins on first mount). */
  const focusedIdRef = useRef(null)
  useEffect(() => {
    if (!focusPublication || focusedIdRef.current === focusPublication.id) return
    focusedIdRef.current = focusPublication.id
    selectItem(focusPublication)
    onFocusHandled?.()
  }, [focusPublication, selectItem, onFocusHandled])

  /* Returning from the dedicated edit page: restore the list's scroll and put
     focus back on the row that opened the editor. */
  useEffect(() => {
    if (selected) return
    const origin = listOriginRef.current
    if (!origin) return
    listOriginRef.current = null
    restoreOrigin(origin)

    const id = openedItemIdRef.current
    if (id == null) return
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-admin-item="${CSS.escape(String(id))}"]`)
        ?.focus({ preventScroll: true })
    })
  }, [selected])

  /* Closing a pop-up hands focus back to the control that opened it. */
  useEffect(() => {
    if (confirmOpen) return
    const origin = modalOriginRef.current
    if (!origin) return
    modalOriginRef.current = null
    restoreOrigin(origin)
  }, [confirmOpen])

  /* ------------------------------ genres ------------------------------ */

  function addGenre(name) {
    const clean = name.trim()
    if (!clean) return
    setSelectedGenres((prev) =>
      prev.some((genre) => genre.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    )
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

  /* ------------------------------- tags ------------------------------- */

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

  /* ------------------------------ cover ------------------------------- */

  /*
   * The chosen cover stays local until “Save details” is pressed — nothing is
   * written to the public bucket before then, so swapping the image never leaves
   * an orphaned upload behind.
   */
  function handleCoverFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setNewCoverFile(file)
    setNewCoverUrl(URL.createObjectURL(file))
    setCoverRemoved(false)
    setCoverStatus({ type: 'info', message: `“${file.name}” selected — it uploads when you save.` })
  }

  function removeCover() {
    setNewCoverFile(null)
    setNewCoverUrl(null)
    setCoverRemoved(true)
    setCoverStatus({ type: 'info', message: 'Cover will be removed when you save.' })
  }

  const coverPreviewUrl = newCoverUrl ?? (coverRemoved ? null : selected?.coverImage ?? null)

  /* ---------------------------- characters ---------------------------- */

  function addCharacter() {
    setCharacters((prev) => [...prev, { id: null, name: '', description: '', role: '' }])
  }

  function updateCharacterRow(index, field, value) {
    setCharacters((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)))
  }

  function removeCharacterRow(index) {
    setCharacters((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSaveCharacters() {
    if (!selected) return
    setCharBusy(true)
    setCharStatus(null)
    try {
      const data = await savePublicationCharacters(selected.id, characters)
      setCharacters(data?.characters ?? [])
      setCharStatus({ type: 'ok', message: 'Characters saved.' })
    } catch (err) {
      setCharStatus({ type: 'error', message: err?.message ?? 'Could not save characters.' })
    } finally {
      setCharBusy(false)
    }
  }

  /* ------------------------------ submit ------------------------------ */

  async function handleSubmit(event) {
    event.preventDefault()
    if (!selected) return
    const wasFeatured = Boolean(selected.featured)
    if (!form.title.trim()) {
      setStatus({ type: 'error', message: 'Enter a title.' })
      return
    }
    const needsWorkStatus = type === 'novel'
    if (needsWorkStatus && !form.workStatus) {
      setStatus({ type: 'error', message: 'Select a work status (ongoing or completed).' })
      return
    }
    if (type === 'article' && !form.format) {
      setStatus({ type: 'error', message: 'Select a format.' })
      return
    }
    if (type === 'story' && !form.readingTimeMinutes) {
      setStatus({ type: 'error', message: 'Select a reading time.' })
      return
    }

    setBusy(true)
    setStatus(null)

    const payload = {
      title: form.title.trim(),
      language: form.language,
      status: form.status,
      featured: form.featured,
      excerpt: type === 'article' ? null : form.excerpt.trim() || null,
      description: form.description.trim() || null,
      publicationYear: form.publicationYear === '' ? null : form.publicationYear,
    }

    if (showGenres) {
      payload.genres = selectedGenres
      payload.tags = tags
    }
    if (type === 'poem') {
      payload.collection = form.collection.trim() || null
      payload.mood = form.mood.trim() || null
      payload.poemLength = form.poemLength || null
    }
    if (type === 'article') {
      payload.format = form.format
    }
    if (type === 'story') {
      payload.readingTimeMinutes = form.readingTimeMinutes
    }
    if (needsWorkStatus) {
      payload.workStatus = form.workStatus
    }
    if (coverRemoved) payload.coverMediaId = null

    try {
      /* Upload a newly chosen cover now — the only moment anything reaches the bucket. */
      if (newCoverFile) {
        const uploaded = await uploadPublicationCover(newCoverFile)
        const mediaId = uploaded?.media?.id ?? null
        if (!mediaId) throw new Error('The cover upload did not return an image.')
        payload.coverMediaId = mediaId
      }

      const data = await updatePublication(selected.id, payload)
      const saved = data?.publication
      if (saved) {
        setSelected(saved)
        setForm(formFromItem(saved))
        setSelectedGenres((saved.genres ?? []).map((genre) => genre.name))
        setTags((saved.tags ?? []).map((tag) => tag.name))
        setItems((prev) => prev.map((item) => (item.id === saved.id ? saved : item)))
        /* Keep the featured tally in step when the flag changed on save. */
        if (Boolean(saved.featured) !== wasFeatured) {
          setFeaturedCount((count) => Math.max(0, count + (saved.featured ? 1 : -1)))
        }
      }
      setNewCoverFile(null)
      setNewCoverUrl(null)
      setCoverRemoved(false)
      setCoverStatus(null)
      setStatus({ type: 'ok', message: 'Details saved.' })
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not save the publication.' })
    } finally {
      setBusy(false)
    }
  }

  /* Leave the dedicated edit page and return to the list of works. */
  function backToList() {
    setSelected(null)
    setCharacters([])
    setStatus(null)
    setCoverStatus(null)
    setCharStatus(null)
    setNewCoverFile(null)
    setNewCoverUrl(null)
    setCoverRemoved(false)
  }

  function requestDelete() {
    if (!selected || busy) return
    modalOriginRef.current = captureOrigin()
    setConfirmOpen(true)
  }

  async function confirmDelete() {
    if (!selected) return
    setBusy(true)
    setStatus(null)
    try {
      await deletePublication(selected.id)
      setItems((prev) => prev.filter((item) => item.id !== selected.id))
      /* The whole edit page is going away too, so let the list restore win. */
      modalOriginRef.current = null
      setSelected(null)
      setCharacters([])
      setConfirmOpen(false)
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not delete the publication.' })
      setConfirmOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`admin-pubs${selected ? ' admin-pubs--editing' : ''}`}>
      {!selected && (
      <div className="admin-pubs__col">
        <div className="admin-panel">
          <h2 className="admin-panel__title">{TYPE_PLURAL[type]} ({items.length})</h2>
          <p className="admin-form__hint">
            Select a {TYPE_LABELS[type].toLowerCase()} to edit its details.{' '}
            {showSections
              ? `Its ${type === 'novel' ? 'chapters' : 'sections'} are managed in the panel below.`
              : 'Its content can be edited along with the details.'}
          </p>

          {loading && <div className="admin-status"><span className="admin-spinner" />Loading…</div>}
          {!loading && loadError && <div className="admin-status admin-status--error" role="alert">{loadError}</div>}
          {!loading && !loadError && items.length === 0 && (
            <p className="admin-empty">
              No {TYPE_PLURAL[type].toLowerCase()} yet. Create one in the Publications section.
            </p>
          )}

          {!loading && !loadError && items.length > 0 && (
            <>
              <ul className="admin-pub-list">
                {items.map((item) => (
                  <li key={item.id} className="admin-pub-row">
                    <button
                      type="button"
                      className={`admin-pub-item admin-pub-item--selectable${selected?.id === item.id ? ' is-active' : ''}`}
                      data-admin-item={item.id}
                      onClick={() => selectItem(item)}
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
                        <span>{item.language}</span>
                        {item.genres?.length > 0 && (
                          <>
                            <span>·</span>
                            <span>{item.genres.map((genre) => genre.name).join(', ')}</span>
                          </>
                        )}
                        {item.hasContent === false && (<><span>·</span><span>no content</span></>)}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--ghost admin-pub-row__edit"
                      onClick={() => onViewReviews?.(item)}
                    >
                      Reviews
                    </button>
                  </li>
                ))}
              </ul>

              {loadMoreError && (
                <div className="admin-status admin-status--error" role="alert">
                  <span>{loadMoreError}</span>
                  <button
                    className="admin-btn admin-btn--ghost"
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                  >
                    Retry
                  </button>
                </div>
              )}

              {hasMore && !loadMoreError && (
                <div
                  ref={sentinelRef}
                  className="admin-status"
                  role="status"
                  aria-live="polite"
                  style={{ minHeight: 28 }}
                >
                  {loadingMore && (<><span className="admin-spinner" />Loading more…</>)}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      )}

      {selected && (
      <div className="admin-pubs__col">
        <button
          type="button"
          className="admin-btn admin-btn--ghost admin-back-link"
          onClick={backToList}
        >
          ← Back to list
        </button>
        <>
            <form className="admin-panel" onSubmit={handleSubmit}>
              <h2 className="admin-panel__title">Edit {TYPE_LABELS[type].toLowerCase()}</h2>
              <p className="admin-form__hint">
                Slug: <code>{selected.slug}</code>
              </p>

              <div className="admin-form__body">
                <label className="admin-field">
                  <span className="admin-field__label">Title</span>
                  <input
                    className="admin-input"
                    type="text"
                    value={form.title}
                    maxLength={255}
                    onChange={(e) => update('title', e.target.value)}
                  />
                </label>

                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span className="admin-field__label">Language</span>
                    <select className="admin-select" value={form.language} onChange={(e) => update('language', e.target.value)}>
                      {languageOptions.map((language) => (
                        <option key={language.value} value={language.value}>{language.label}</option>
                      ))}
                    </select>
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

                  <label className="admin-field">
                    <span className="admin-field__label">Status</span>
                    <select className="admin-select" value={form.status} onChange={(e) => update('status', e.target.value)}>
                      {STATUSES.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>

                  <div className="admin-field">
                    <span className="admin-field__label">Featured</span>
                    <label className="admin-checkbox">
                      <input
                        type="checkbox"
                        checked={form.featured}
                        onChange={(e) => handleFeaturedToggle(e.target.checked)}
                      />
                      Show on the home page
                    </label>
                    {hasFeaturedCap && (
                      <p className="admin-form__hint">
                        {featuredCount} of {FEATURED_LIMIT} featured {TYPE_PLURAL[type].toLowerCase()} used.
                      </p>
                    )}
                    {featuredNotice && (
                      <p className="admin-alert admin-alert--error" role="alert">{featuredNotice}</p>
                    )}
                  </div>
                </div>

                {showGenres && (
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

                {type !== 'article' && (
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

                {type === 'poem' && (
                  <div className="admin-form-grid">
                    <label className="admin-field">
                      <span className="admin-field__label">Collection</span>
                      <input
                        className="admin-input"
                        type="text"
                        maxLength={150}
                        value={form.collection}
                        placeholder="e.g. Monsoon Poems"
                        onChange={(e) => update('collection', e.target.value)}
                      />
                    </label>
                    <label className="admin-field">
                      <span className="admin-field__label">Mood</span>
                      <input
                        className="admin-input"
                        type="text"
                        maxLength={100}
                        value={form.mood}
                        placeholder="e.g. melancholy"
                        onChange={(e) => update('mood', e.target.value)}
                      />
                    </label>
                    <label className="admin-field">
                      <span className="admin-field__label">Length</span>
                      <select className="admin-select" value={form.poemLength} onChange={(e) => update('poemLength', e.target.value)}>
                        <option value="">Not set</option>
                        <option value="short">Short</option>
                        <option value="long">Long</option>
                      </select>
                    </label>
                  </div>
                )}

                {type === 'article' && (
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

                {type === 'story' && (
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

                {type === 'novel' && (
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

                {showContent && (
                  <div className="admin-field">
                    <span className="admin-field__label">Content</span>
                    <p className="admin-form__hint">
                      {selected.hasContent
                        ? 'This work already has a document. Use “Update content” below to change it.'
                        : 'This work has no document yet. Use “Update content” below to add one.'}
                    </p>
                  </div>
                )}

                <div className="admin-field">
                  <div className="admin-inline">
                    <button
                      className="admin-btn admin-btn--ghost"
                      type="button"
                      onClick={() => coverRef.current?.click()}
                      disabled={busy}
                    >
                      {coverPreviewUrl ? 'Change cover' : 'Choose image'}
                    </button>
                    {coverPreviewUrl && (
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
                    <img className="admin-cover-preview" src={coverPreviewUrl} alt="Cover" />
                  )}
                </div>

                {status && (
                  <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
                    {status.message}
                  </p>
                )}

                <div className="admin-form-actions">
                  <button className="admin-btn admin-btn--primary" type="submit" disabled={busy}>
                    {busy ? 'Saving…' : 'Save details'}
                  </button>
                  {showContent && (
                    <button
                      className="admin-btn admin-btn--ghost"
                      type="button"
                      onClick={() => setContentModalOpen(true)}
                      disabled={busy}
                    >
                      Update content
                    </button>
                  )}
                  {selected.hasContent && (
                    <button
                      className="admin-btn admin-btn--ghost"
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      disabled={busy}
                    >
                      Read content
                    </button>
                  )}
                  <button
                    className="admin-btn admin-btn--ghost"
                    type="button"
                    onClick={() => onViewReviews?.(selected)}
                    disabled={busy}
                  >
                    Reviews
                  </button>
                  <button
                    className="admin-btn admin-btn--danger"
                    type="button"
                    onClick={requestDelete}
                    disabled={busy}
                  >
                    Delete {TYPE_LABELS[type].toLowerCase()}
                  </button>
                </div>
              </div>
            </form>

            {showCharacters && (
              <div className="admin-panel">
                <h2 className="admin-panel__title">Characters</h2>
                <p className="admin-form__hint">
                  Add the cast of this {TYPE_LABELS[type].toLowerCase()}. Name and description are both
                  optional — skip this entirely if you don’t need it.
                </p>

                {charLoading ? (
                  <div className="admin-status"><span className="admin-spinner" />Loading characters…</div>
                ) : (
                  <>
                    {characters.length === 0 && (
                      <p className="admin-empty">No characters yet.</p>
                    )}

                    <div className="admin-char-list">
                      {characters.map((character, index) => (
                        <div key={character.id ?? `new-${index}`} className="admin-char-row">
                          <div className="admin-form-grid">
                            <label className="admin-field">
                              <span className="admin-field__label">Name</span>
                              <input
                                className="admin-input"
                                type="text"
                                maxLength={150}
                                value={character.name ?? ''}
                                placeholder="Optional"
                                onChange={(e) => updateCharacterRow(index, 'name', e.target.value)}
                              />
                            </label>
                            <label className="admin-field">
                              <span className="admin-field__label">Role</span>
                              <input
                                className="admin-input"
                                type="text"
                                maxLength={100}
                                value={character.role ?? ''}
                                placeholder="e.g. protagonist"
                                onChange={(e) => updateCharacterRow(index, 'role', e.target.value)}
                              />
                            </label>
                          </div>
                          <label className="admin-field">
                            <span className="admin-field__label">Description</span>
                            <textarea
                              className="admin-textarea"
                              rows={2}
                              maxLength={2000}
                              value={character.description ?? ''}
                              placeholder="Optional"
                              onChange={(e) => updateCharacterRow(index, 'description', e.target.value)}
                            />
                          </label>
                          <button
                            type="button"
                            className="admin-btn admin-btn--ghost"
                            onClick={() => removeCharacterRow(index)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="admin-inline admin-char-actions">
                      <button className="admin-btn admin-btn--ghost" type="button" onClick={addCharacter}>
                        + Add character
                      </button>
                      <button
                        className="admin-btn admin-btn--primary"
                        type="button"
                        onClick={handleSaveCharacters}
                        disabled={charBusy}
                      >
                        {charBusy ? 'Saving…' : 'Save characters'}
                      </button>
                    </div>

                    {charStatus && (
                      <p className={`admin-alert admin-alert--${charStatus.type}`} role={charStatus.type === 'error' ? 'alert' : 'status'}>
                        {charStatus.message}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {showSections && <AdminPublicationSections publication={selected} />}
          </>
      </div>
      )}

      {confirmOpen && selected && (
        <div
          className="admin-modal"
          role="presentation"
          onClick={() => { if (!busy) setConfirmOpen(false) }}
        >
          <div
            className="admin-modal__card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-delete-title"
            aria-describedby="admin-delete-text"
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

            <h3 className="admin-modal__title" id="admin-delete-title">
              Delete this {TYPE_LABELS[type].toLowerCase()}?
            </h3>
            <p className="admin-modal__text" id="admin-delete-text">
              <strong>{selected.title}</strong> will be permanently removed, along with its content,
              cover image, genres, tags and characters. This action cannot be undone.
            </p>

            <div className="admin-modal__actions">
              <button
                className="admin-btn admin-btn--ghost"
                type="button"
                onClick={() => setConfirmOpen(false)}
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
                {busy ? 'Deleting…' : `Delete ${TYPE_LABELS[type].toLowerCase()}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {previewOpen && selected && (
        <PublicationContentPreview
          publicationId={selected.id}
          heading={`${selected.title} — content`}
          onClose={() => setPreviewOpen(false)}
        />
      )}
      {contentModalOpen && selected && (
        <PublicationContentEditorModal
          publicationId={selected.id}
          heading={`${selected.title} — update content`}
          hasContent={selected.hasContent}
          onSaved={() => {
            setSelected((prev) => (prev ? { ...prev, hasContent: true } : prev))
            setItems((prev) => prev.map((item) => (item.id === selected.id ? { ...item, hasContent: true } : item)))
          }}
          onClose={() => setContentModalOpen(false)}
        />
      )}
    </div>
  )
}
