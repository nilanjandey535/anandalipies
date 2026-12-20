import * as service from '../services/adminDashboard.service.js'

/** GET /api/admin/dashboard/overview — requires a valid session. */
export async function getOverview(_req, res) {
  const overview = await service.getOverview()
  res.json(overview)
}
