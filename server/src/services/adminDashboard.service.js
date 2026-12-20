import * as repository from '../repositories/adminStats.repository.js'

const TYPE_LABELS = {
  poem: 'Poetry',
  story: 'Stories',
  novel: 'Novels',
  article: 'Articles',
}

/** Aggregate the numbers shown on the admin dashboard overview. */
export async function getOverview() {
  const [counts, recentRows] = await Promise.all([
    repository.getCounts(),
    repository.findRecentPublications(5),
  ])

  const statusCount = Object.fromEntries(counts.byStatus.map((row) => [row.status, row.count]))
  const typeCount = Object.fromEntries(counts.byType.map((row) => [row.type, row.count]))

  return {
    stats: {
      total: counts.byType.reduce((sum, row) => sum + row.count, 0),
      published: statusCount.published ?? 0,
      drafts: statusCount.draft ?? 0,
      media: counts.mediaTotal,
      pendingReviews: counts.pendingReviews,
    },
    byType: Object.entries(TYPE_LABELS).map(([type, label]) => ({
      type,
      label,
      count: typeCount[type] ?? 0,
    })),
    recent: recentRows.map((row) => ({
      id: row.id,
      title: row.title,
      type: row.type,
      typeLabel: TYPE_LABELS[row.type] ?? row.type,
      status: row.status,
      createdAt: row.created_at,
    })),
  }
}
