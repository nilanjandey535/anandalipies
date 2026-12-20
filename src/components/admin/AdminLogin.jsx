import { useEffect, useState } from 'react'

import * as adminApi from '../../lib/adminApi'
import PasswordField from './PasswordField'
import AdminThemeToggle from './AdminThemeToggle'
import Link from '../Link'

/**
 * Admin sign-in screen. Rendered whenever there is no valid session, so any
 * visit to /admin lands here until the administrator authenticates.
 *
 * It also hosts the "forgot password" flow: clicking "Forgot password?" emails
 * a 6-digit OTP to the fixed administrator address (via EmailJS), then the
 * administrator verifies it and sets a new password — all without leaving the card.
 *
 * @param {{
 *   onLogin: (email: string, password: string) => Promise<unknown>,
 *   theme: 'light' | 'dark',
 *   onToggleTheme: () => void,
 *   notice?: string | null,
 * }} props
 */
export default function AdminLogin({ onLogin, theme, onToggleTheme, notice: initialNotice = null }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Forgot-password flow
  const [mode, setMode] = useState('signin') // 'signin' | 'forgot'
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [notice, setNotice] = useState(initialNotice)
  // Seconds left before "Resend code" can be pressed again (0 = enabled).
  const [cooldown, setCooldown] = useState(0)

  // Tick the Resend cooldown down to zero, one second at a time.
  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await onLogin(email, password)
      // On success the parent swaps this screen out for the dashboard.
    } catch (err) {
      setError(err?.message ?? 'Sign-in failed. Please try again.')
      setSubmitting(false)
    }
  }

  /** Request (or re-send) the OTP email. The recipient is fixed in EmailJS. */
  async function sendCode() {
    setSubmitting(true)
    setError(null)
    try {
      await adminApi.forgotPassword()
      setNotice('A 6-digit code has been sent. It expires in 10 minutes.')
      // Lock the Resend button for 10 seconds so the same code is not requested
      // over and over (and the mail quota is protected).
      setCooldown(10)
    } catch (err) {
      setError(err?.message ?? 'Could not send the code. Please try again.')
      setNotice(null)
    } finally {
      setSubmitting(false)
    }
  }

  /** Open the reset card and email the code straight away. */
  function openForgotPassword() {
    setMode('forgot')
    setError(null)
    setNotice('Sending a verification code…')
    setOtp('')
    setNewPassword('')
    setConfirmPassword('')
    sendCode()
  }

  function backToSignIn() {
    setMode('signin')
    setError(null)
    setNotice(null)
    setSubmitting(false)
  }

  /** Verify the OTP and store the new password. */
  async function handleResetPassword(event) {
    event.preventDefault()
    setError(null)

    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await adminApi.resetPassword(otp, newPassword)
      setMode('signin')
      setPassword('')
      setOtp('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Your password has been updated. Please sign in.')
    } catch (err) {
      // On the 3rd wrong code the backend invalidates it and sends a fresh one
      // straight away — restart the cooldown and tell the admin to check email.
      if (err?.code === 'OTP_ATTEMPTS_EXCEEDED') {
        setCooldown(10)
        setNotice('Too many incorrect attempts. A new code has been sent to the administrator email.')
      }
      setError(err?.message ?? 'Could not reset the password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-login">
      <AdminThemeToggle theme={theme} onToggle={onToggleTheme} className="admin-theme-toggle--float" />

      {mode === 'signin' && (
        <form className="admin-login__card" onSubmit={handleSubmit} noValidate>
          <span className="admin-login__mark" aria-hidden="true">আ</span>
          <h1 className="admin-login__title">Admin Access</h1>
          <p className="admin-login__subtitle">Anandalipi publishing dashboard</p>

          <div className="admin-field">
            <label className="admin-field__label" htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              className="admin-input"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <PasswordField
            label="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />

          <div className="admin-login__row">
            <button type="button" className="admin-login__forgot" onClick={openForgotPassword}>
              Forgot password?
            </button>
          </div>

          {notice && (
            <p className="admin-login__notice" role="status">{notice}</p>
          )}

          {error && (
            <p className="admin-login__error" role="alert">{error}</p>
          )}

          <button className="admin-btn admin-btn--primary admin-btn--block" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>

          <Link className="admin-login__back" to="/">← Back to site</Link>
        </form>
      )}

      {mode === 'forgot' && (
        <form className="admin-login__card" onSubmit={handleResetPassword} noValidate>
          <span className="admin-login__mark" aria-hidden="true">আ</span>
          <h1 className="admin-login__title">Enter verification code</h1>
          <p className="admin-login__subtitle">Sent to the administrator email</p>

          {notice && (
            <p className="admin-login__notice" role="status">{notice}</p>
          )}

          <div className="admin-field">
            <label className="admin-field__label" htmlFor="reset-otp">6-digit code</label>
            <input
              id="reset-otp"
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

          <PasswordField
            label="New password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
          />

          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
          />

          {error && (
            <p className="admin-login__error" role="alert">{error}</p>
          )}

          <button className="admin-btn admin-btn--primary admin-btn--block" type="submit" disabled={submitting}>
            {submitting ? 'Please wait…' : 'Reset password'}
          </button>

          <button
            type="button"
            className="admin-login__forgot"
            onClick={sendCode}
            disabled={submitting || cooldown > 0}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>

          <button type="button" className="admin-login__back" onClick={backToSignIn}>← Back to sign in</button>
        </form>
      )}
    </div>
  )
}
