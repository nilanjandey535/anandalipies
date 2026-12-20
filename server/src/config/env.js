import path from 'node:path'
import { fileURLToPath } from 'node:url'

import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load the single project-root .env regardless of the process working directory.
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

function required(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

function positiveInt(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databaseUrl: required('DATABASE_URL'),
  tigris: {
    accessKeyId: process.env.TIGRIS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.TIGRIS_SECRET_ACCESS_KEY ?? '',
    endpoint: process.env.TIGRIS_ENDPOINT ?? 'https://t3.storage.dev',
    region: process.env.TIGRIS_REGION ?? 'auto',
    publicBucket: process.env.TIGRIS_PUBLIC_BUCKET ?? '',
    privateBucket: process.env.TIGRIS_PRIVATE_BUCKET ?? '',
    backupBucket: process.env.TIGRIS_BACKUP_BUCKET ?? '',
    publicBaseUrl: (process.env.TIGRIS_PUBLIC_BASE_URL ?? '').replace(/\/+$/, ''),
  },
  // Server-side admin sessions. See src/services/adminAuth.service.js.
  adminSession: {
    cookieName: process.env.ADMIN_SESSION_COOKIE_NAME ?? 'al_admin_session',
    idleMinutes: positiveInt(process.env.ADMIN_SESSION_IDLE_MINUTES, 30),
    absoluteHours: positiveInt(process.env.ADMIN_SESSION_ABSOLUTE_HOURS, 24),
    cleanupMinutes: positiveInt(process.env.ADMIN_SESSION_CLEANUP_MINUTES, 1440),
    // 'lax' works for localhost (same-site, different port). Set to 'none'
    // (with HTTPS) when the frontend and API live on different sites.
    cookieSameSite: process.env.ADMIN_COOKIE_SAMESITE ?? 'lax',
  },
  // EmailJS — transactional email for OTP / password-reset codes. The template
  // owns the recipient ("To Email"); the backend only supplies {{otp}}/{{expiry_minutes}}.
  // Credentials are optional so the API still boots without them; sending an OTP
  // then fails loudly (in production) rather than silently dropping the mail.
  emailjs: {
    serviceId: process.env.EMAILJS_SERVICE_ID ?? '',
    templateId: process.env.EMAILJS_TEMPLATE_ID ?? '',
    publicKey: process.env.EMAILJS_PUBLIC_KEY ?? '',
    privateKey: process.env.EMAILJS_PRIVATE_KEY ?? '',
  },
}

export const isProd = env.nodeEnv === 'production'
