/* =========================================================
   Articles — helpers + hero artwork
   ========================================================= */

import articlesArtwork from '../../assets/articles_card.png'

export const ARTICLES_HERO_IMAGE = articlesArtwork

export const ARTICLES_PER_PAGE = 6

/* Score candidate articles by shared category and tags, then return
   the top `limit` matches (excluding the current one). */
export function getRelatedArticles(article, limit = 3, all = []) {
  if (!article) return []
  const categories = new Set([article.category])
  const tags = new Set(article.tags || [])

  return all
    .filter((candidate) => candidate.id !== article.id)
    .map((candidate) => ({
      candidate,
      score:
        (categories.has(candidate.category) ? 3 : 0) +
        (candidate.tags || []).filter((tag) => tags.has(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || (b.candidate.rating || 0) - (a.candidate.rating || 0))
    .slice(0, limit)
    .map(({ candidate }) => candidate)
}
