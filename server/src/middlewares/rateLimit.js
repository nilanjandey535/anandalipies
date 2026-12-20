import rateLimit from 'express-rate-limit'

/** Basic abuse protection for the public API surface. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' },
  },
})

/** Stricter limiter for the admin login endpoint (brute-force protection). */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many sign-in attempts. Please try again later.',
    },
  },
})

/**
 * Limiter for the anonymous review / reply submission endpoints. Readers are
 * not signed in, so a modest cap per IP keeps the write endpoints from being
 * flooded without getting in the way of genuine visitors.
 */
export const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many submissions. Please try again later.',
    },
  },
})

/** Limits OTP requests/verifications per IP to slow down guessing. */
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many OTP requests. Please try again later.',
    },
  },
})

/**
 * Stricter limiter for the admin password-reset endpoints (each request sends
 * an email, so the cap also protects the mail quota).
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many password-reset attempts. Please try again later.',
    },
  },
})
