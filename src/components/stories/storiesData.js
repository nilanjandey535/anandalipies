/* =========================================================
   Stories — helpers + hero artwork
   ========================================================= */

/* Cover / illustration images are generated through the site image
   service. */
const IMG = (prompt, size = 'portrait_4_3') =>
  `https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt
  )}&image_size=${size}`

/* Extract all readable text from a chapter. A chapter may carry
   either a flat `paragraphs` array or a rich `content` array of
   typed blocks (paragraph / heading / blockquote / image). */
function chapterText(chapter) {
  if (Array.isArray(chapter.content)) {
    return chapter.content
      .filter((b) => b && b.type !== 'image')
      .map((b) => b.text || b.caption || '')
      .join(' ')
  }
  return (chapter.paragraphs || []).join(' ')
}

/* Word count for the metadata panel. Splits on whitespace and counts
   non-empty tokens. */
export function calculateWordCount(story) {
  const text = (story.chapters || []).map(chapterText).join(' ')
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  return tokens.length
}

/* A story is either `standalone` (read in one sitting) or
   `serialized` (broken into selectable episodes). The `chapters`
   array doubles as the episode list for serialized stories. */
export function getStoryType(story) {
  return story.storyType === 'serialized' ? 'serialized' : 'standalone'
}

export function getStoryTypeLabel(story) {
  if (getStoryType(story) === 'serialized') {
    if (story.seriesStatus === 'ongoing') return 'Ongoing Series'
    const count = (story.chapters || []).length
    return count > 0 ? `${count} Parts` : 'Series'
  }
  return 'Standalone Story'
}

/* Score candidate stories by shared genres and tags, then return the
   top `limit` matches (excluding the current one). */
export function getRelatedStories(story, allStories, limit = 3) {
  if (!story || !Array.isArray(allStories)) return []
  const genres = new Set(story.genres || [story.genre].filter(Boolean))
  const tags = new Set(story.tags || [])

  const scored = allStories
    .filter((s) => s.id !== story.id)
    .map((candidate) => {
      const cGenres = candidate.genres || [candidate.genre].filter(Boolean)
      const cTags = candidate.tags || []
      let score = 0
      cGenres.forEach((g) => { if (genres.has(g)) score += 2 })
      cTags.forEach((t) => { if (tags.has(t)) score += 1 })
      return { candidate, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.candidate)

  if (scored.length >= limit) return scored

  const used = new Set(scored.map((s) => s.id))
  const fillers = allStories
    .filter((s) => s.id !== story.id && !used.has(s.id))
    .slice(0, limit - scored.length)
  return [...scored, ...fillers]
}

export const STORIES_PER_PAGE = 6

/* Hero background illustration (writing desk / vintage books) */
export const STORIES_HERO_IMAGE = IMG(
  'A vintage wooden writer desk with stacked old books, an open journal, a fountain pen and warm lamp light, dried flowers, antique literary still life photograph, ivory and gold tones, no text',
  'landscape_16_9'
)
