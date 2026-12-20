import { useCallback, useEffect, useRef, useState } from 'react'

import { deleteGalleryMedia, listGalleryMedia, uploadGalleryImage } from '../../lib/adminApi'

const PAGE_SIZE = 15

/**
 * Media section — upload images from the device straight into the home gallery.
 *
 * Every file is POSTed to /api/admin/media, which runs the standard pipeline:
 *   optimise to WebP (≤1000×1000) → store in the Tigris public bucket →
 *   insert the object key + metadata into media_assets as `home_gallery`.
 */
export default function AdminMedia() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(null)
  const [uploads, setUploads] = useState([])
  const [busy, setBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState(null)
  const inputRef = useRef(null)
  const sentinelRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setLoadMoreError(null)
    setCursor(null)
    setHasMore(false)
    try {
      const data = await listGalleryMedia({ limit: PAGE_SIZE })
      setItems(data?.media ?? [])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
    } catch (err) {
      setError(err?.message ?? 'Could not load media.')
    } finally {
      setLoading(false)
    }
  }, [])

  /* Append the next page using the cursor so scrolling walks the whole gallery. */
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore || !cursor) return
    setLoadingMore(true)
    setLoadMoreError(null)
    try {
      const data = await listGalleryMedia({ limit: PAGE_SIZE, cursor })
      setItems((prev) => [...prev, ...(data?.media ?? [])])
      setCursor(data?.nextCursor ?? null)
      setHasMore(Boolean(data?.hasMore))
    } catch (err) {
      setLoadMoreError(err?.message ?? 'Could not load more media.')
    } finally {
      setLoadingMore(false)
    }
  }, [loading, loadingMore, hasMore, cursor])

  /* Defer the loader so its state updates don't run synchronously in the effect. */
  useEffect(() => { Promise.resolve().then(load) }, [load])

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

  /* Close the delete confirmation with Escape. */
  useEffect(() => {
    if (!pendingDelete) return undefined
    function onKey(event) {
      if (event.key === 'Escape' && !deleting) setPendingDelete(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingDelete, deleting])

  async function confirmDelete() {
    if (!pendingDelete) return
    setDeleting(true)
    setActionError(null)
    try {
      await deleteGalleryMedia(pendingDelete.id)
      setItems((prev) => prev.filter((item) => item.id !== pendingDelete.id))
      setPendingDelete(null)
    } catch (err) {
      setActionError(err?.message ?? 'Could not delete the image.')
    } finally {
      setDeleting(false)
    }
  }

  async function handleFiles(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return

    setBusy(true)
    const results = files.map((file) => ({ name: file.name, status: 'pending', message: 'Uploading…' }))
    setUploads(results)

    for (let i = 0; i < files.length; i += 1) {
      try {
        const data = await uploadGalleryImage(files[i])
        results[i] = { name: files[i].name, status: 'done', message: 'Stored as home_gallery' }
        setUploads([...results])
        if (data?.media) setItems((prev) => [data.media, ...prev])
      } catch (err) {
        results[i] = { name: files[i].name, status: 'error', message: err?.message ?? 'Upload failed' }
        setUploads([...results])
      }
    }

    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="admin-media">
      <div className="admin-panel">
        <h2 className="admin-panel__title">Upload images</h2>
        <p className="admin-form__hint">
          Images are optimised and saved to the public bucket, then recorded in
          <code> media_assets </code> with <code>media_type = home_gallery</code>. They appear in the
          home page Photography section and the Photos gallery.
        </p>

        <label className={`admin-drop${busy ? ' is-busy' : ''}`}>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/tiff"
            multiple
            onChange={handleFiles}
            disabled={busy}
          />
          <span className="admin-drop__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
              strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 16V4M7 9l5-5 5 5" />
              <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
            </svg>
          </span>
          <span className="admin-drop__title">{busy ? 'Uploading…' : 'Choose images from your device'}</span>
          <span className="admin-drop__hint">JPEG, PNG, WebP, GIF, AVIF or TIFF · up to 15 MB each</span>
        </label>

        {uploads.length > 0 && (
          <ul className="admin-uploads">
            {uploads.map((upload, index) => (
              <li key={`${upload.name}-${index}`} className={`admin-uploads__item is-${upload.status}`}>
                <span className="admin-uploads__name" title={upload.name}>{upload.name}</span>
                <span className="admin-uploads__msg">{upload.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="admin-panel">
        <h2 className="admin-panel__title">Home gallery ({items.length})</h2>

        {loading && (
          <div className="admin-status"><span className="admin-spinner" />Loading media…</div>
        )}

        {!loading && error && (
          <div className="admin-status admin-status--error" role="alert">{error}</div>
        )}

        {!loading && !error && items.length === 0 && (
          <p className="admin-empty">No images yet. Upload one above to get started.</p>
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <ul className="admin-media__grid">
              {items.map((item) => (
                <li key={item.id} className="admin-media__card">
                  <img className="admin-media__img" src={item.url} alt={item.altText ?? ''} loading="lazy" />
                  <div className="admin-media__meta">
                    <span>{item.width}×{item.height}</span>
                    <a className="admin-media__link" href={item.url} target="_blank" rel="noreferrer">
                      Open ↗
                    </a>
                  </div>
                  <div className="admin-media__actions">
                    <button
                      className="admin-btn admin-btn--danger admin-media__delete"
                      type="button"
                      onClick={() => { setActionError(null); setPendingDelete(item) }}
                    >
                      Delete
                    </button>
                  </div>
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

      {pendingDelete && (
        <div
          className="admin-modal"
          role="presentation"
          onClick={() => { if (!deleting) setPendingDelete(null) }}
        >
          <div
            className="admin-modal__card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-media-delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="admin-modal__title" id="admin-media-delete-title">Delete this image?</h3>
            <p className="admin-modal__text">
              The image will be deleted from <code>media_assets</code>. The
              stored file is left in the bucket. This action cannot be undone.
            </p>
            {actionError && (
              <p className="admin-alert admin-alert--error" role="alert">{actionError}</p>
            )}
            <div className="admin-modal__actions">
              <button
                className="admin-btn admin-btn--ghost"
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                autoFocus
              >
                Cancel
              </button>
              <button
                className="admin-btn admin-btn--danger-solid"
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Delete image'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
