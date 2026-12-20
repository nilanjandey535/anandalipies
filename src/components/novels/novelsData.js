/* =========================================================
   Novels — helpers + hero artwork
   ========================================================= */

import novelsArtwork from '../../assets/novels_card.png'

export const NOVELS_HERO_IMAGE = novelsArtwork

export const NOVELS_PER_PAGE = 6

/* Score candidate novels by shared genre and tags, then return the
   top `limit` matches (excluding the current one). */
export function getRelatedNovels(novel, limit = 3, all = []) {
  if (!novel) return []
  const genres = new Set([novel.genre])
  const tags = new Set(novel.tags || [])

  return all
    .filter((candidate) => candidate.id !== novel.id)
    .map((candidate) => ({
      candidate,
      score:
        (genres.has(candidate.genre) ? 3 : 0) +
        (candidate.tags || []).filter((tag) => tags.has(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || (b.candidate.rating || 0) - (a.candidate.rating || 0))
    .slice(0, limit)
    .map(({ candidate }) => candidate)
}
