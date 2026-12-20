/* =========================================================
   Poetry — helpers
   ========================================================= */

/* Score candidate poems by shared tags, the same collection and the
   same mood, then return the top `limit` matches (excluding the
   current poem). Mirrors getRelatedStories in storiesData.js. */
export function getRelatedPoems(poem, allPoems, limit = 3) {
  if (!poem || !Array.isArray(allPoems)) return []
  const tags = new Set(poem.tags || [])

  const scored = allPoems
    .filter((candidate) => candidate.id !== poem.id)
    .map((candidate) => {
      const cTags = candidate.tags || []
      let score = 0
      cTags.forEach((tag) => { if (tags.has(tag)) score += 1 })
      if (candidate.collection === poem.collection) score += 2
      if (candidate.mood === poem.mood) score += 1
      return { candidate, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.candidate)

  if (scored.length >= limit) return scored

  const used = new Set(scored.map((item) => item.id))
  const fillers = allPoems
    .filter((item) => item.id !== poem.id && !used.has(item.id))
    .slice(0, limit - scored.length)
  return [...scored, ...fillers]
}
