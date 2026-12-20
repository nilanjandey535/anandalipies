import { query } from '../config/db.js'

/** Publication counts grouped by status and by type, plus media + pending reviews. */
export async function getCounts() {
  const [byStatus, byType, media, pendingReviews] = await Promise.all([
    query('SELECT status, COUNT(*)::int AS count FROM publications GROUP BY status'),
    query('SELECT type, COUNT(*)::int AS count FROM publications GROUP BY type'),
    query('SELECT COUNT(*)::int AS count FROM media_assets'),
    query('SELECT COUNT(*)::int AS count FROM reviews WHERE is_published = FALSE'),
  ])

  return {
    byStatus: byStatus.rows,
    byType: byType.rows,
    mediaTotal: media.rows[0]?.count ?? 0,
    pendingReviews: pendingReviews.rows[0]?.count ?? 0,
  }
}

/** Most recently created publications, for the dashboard activity feed. */
export async function findRecentPublications(limit = 5) {
  const sql = `
    SELECT id, type, title, status, created_at
    FROM publications
    ORDER BY created_at DESC
    LIMIT $1
  `
  const result = await query(sql, [limit])
  return result.rows
}
