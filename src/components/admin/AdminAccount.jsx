import { useState } from 'react'

import { changePassword, confirmEmailChange, requestEmailChange } from '../../lib/adminApi'
import PasswordField from './PasswordField'

const MIN_LENGTH = 8

/**
 * "Account" section of the admin dashboard — lets the signed-in administrator
 * change their email address and their password.
 *
 * Email change: confirm the current password, then verify a code. The
 * verification code is delivered by the fixed EmailJS template, so it always
 * arrives at the administrator mailbox — never at the new address. The stored
 * email is only updated once the code is verified.
 *
 * Password change: verify the current password server-side, then revoke every
 * session and send the administrator back to the sign-in screen.
 */
function ChangeEmailPanel({ currentEmail, onEmailChanged }) {
  const [step, setStep] = useState('request') // 'request' | 'verify'
  const [newEmail, setNewEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)

  function backToRequest() {
    setStep('request')
    setOtp('')
    setStatus(null)
  }

  /** Request (or re-send) the verification code. */
  async function handleRequest(event) {
    event.preventDefault()
    setBusy(true)
    setStatus(null)
    try {
      await requestEmailChange(newEmail, password)
      setStep('verify')
      setStatus({
        type: 'ok',
        message: 'A 6-digit code was sent to the administrator email. It expires in 10 minutes.',
      })
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not send the verification code.' })
    } finally {
      setBusy(false)
    }
  }

  /** Verify the code and apply the email change. */
  async function handleConfirm(event) {
    event.preventDefault()
    setBusy(true)
    setStatus(null)
    try {
      const data = await confirmEmailChange(newEmail, otp)
      onEmailChanged?.(data.email)
      setStep('request')
      setNewEmail('')
      setPassword('')
      setOtp('')
      setStatus({
        type: 'ok',
        message: `Your email address is now ${data.email}.`,
      })
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not verify the code.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-panel admin-form">
      <h2 className="admin-panel__title">Change email</h2>
      <p className="admin-form__hint">
        Current address: <strong>{currentEmail}</strong>. Enter a new address and confirm it with
        your password — we&rsquo;ll email a verification code before making the change.
      </p>

      {step === 'request' && (
        <form className="admin-form__body" onSubmit={handleRequest} noValidate>
          <div className="admin-field">
            <label className="admin-field__label" htmlFor="acct-new-email">New email</label>
            <input
              id="acct-new-email"
              className="admin-input"
              type="email"
              name="newEmail"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
            />
          </div>

          <PasswordField
            label="Current password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />

          {status && (
            <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          )}

          <button className="admin-btn admin-btn--primary" type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send verification code'}
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form className="admin-form__body" onSubmit={handleConfirm} noValidate>
          <div className="admin-field">
            <label className="admin-field__label" htmlFor="acct-otp">6-digit code</label>
            <input
              id="acct-otp"
              className="admin-input admin-input--otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              required
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>

          {status && (
            <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          )}

          <button className="admin-btn admin-btn--primary" type="submit" disabled={busy}>
            {busy ? 'Confirming…' : 'Confirm new email'}
          </button>

          <div className="admin-account__actions">
            <button type="button" className="admin-login__forgot" onClick={handleRequest} disabled={busy}>
              Resend code
            </button>
            <button type="button" className="admin-login__forgot" onClick={backToRequest} disabled={busy}>
              Use a different address
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

function ChangePasswordPanel({ onLogout }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    if (next.length < MIN_LENGTH) {
      setStatus({ type: 'error', message: `New password must be at least ${MIN_LENGTH} characters.` })
      return
    }
    if (next !== confirm) {
      setStatus({ type: 'error', message: 'New password and confirmation do not match.' })
      return
    }

    setSaving(true)
    setStatus(null)
    try {
      await changePassword(current, next)
      // The backend revoked every session — return to the sign-in screen.
      onLogout?.('Your password was updated. For your security, all sessions were signed out — please sign in again.')
    } catch (err) {
      setStatus({ type: 'error', message: err?.message ?? 'Could not update the password.' })
      setSaving(false)
    }
  }

  return (
    <div className="admin-panel admin-form">
      <h2 className="admin-panel__title">Change password</h2>
      <p className="admin-form__hint">
        Enter your current password, then choose a new one of at least {MIN_LENGTH} characters.
        All sessions are signed out afterwards.
      </p>

      <form className="admin-form__body" onSubmit={handleSubmit} noValidate>
        <PasswordField
          label="Current password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          autoComplete="current-password"
        />
        <PasswordField
          label="New password"
          value={next}
          onChange={(event) => setNext(event.target.value)}
          autoComplete="new-password"
          placeholder={`At least ${MIN_LENGTH} characters`}
        />
        <PasswordField
          label="Confirm new password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="new-password"
          placeholder="Repeat the new password"
        />

        {status && (
          <p className={`admin-alert admin-alert--${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
            {status.message}
          </p>
        )}

        <button className="admin-btn admin-btn--primary" type="submit" disabled={saving}>
          {saving ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </div>
  )
}

export default function AdminAccount({ admin, onLogout, onEmailChanged }) {
  return (
    <div className="admin-account">
      <ChangeEmailPanel currentEmail={admin?.email} onEmailChanged={onEmailChanged} />
      <ChangePasswordPanel onLogout={onLogout} />
    </div>
  )
}
