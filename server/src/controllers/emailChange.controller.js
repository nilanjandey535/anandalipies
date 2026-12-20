import * as service from '../services/emailChange.service.js'

/** POST /api/admin/auth/email/request — requires a valid session. */
export async function requestEmailChange(req, res) {
  const { newEmail, currentPassword } = req.body
  await service.requestEmailChange({ adminId: req.admin.id, newEmail, currentPassword })
  res.json({ ok: true, sent: true })
}

/** POST /api/admin/auth/email/confirm — requires a valid session. */
export async function confirmEmailChange(req, res) {
  const { newEmail, otp } = req.body
  const { email } = await service.confirmEmailChange({ adminId: req.admin.id, newEmail, otp })
  res.json({ ok: true, email })
}
