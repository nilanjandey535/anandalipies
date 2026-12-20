import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'

import { env, isProd } from './config/env.js'
import { errorHandler } from './middlewares/errorHandler.js'
import { notFoundHandler } from './middlewares/notFoundHandler.js'
import { apiLimiter } from './middlewares/rateLimit.js'
import routes from './routes/index.js'

const app = express()

app.disable('x-powered-by')
app.set('trust proxy', 1)

app.use(helmet())

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : true,
    // Required for the browser to send/receive the admin session cookie.
    credentials: true,
  })
)

app.use(compression())
// Publication authoring posts a whole Plate document, so that route gets a
// much larger JSON limit. Parsing it first means the global 1 MB parser below
// skips it (body-parser leaves already-parsed requests untouched).
app.use('/api/admin/publications', express.json({ limit: '25mb' }))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

if (!isProd) {
  app.use(morgan('dev'))
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() })
})

app.use('/api', apiLimiter, routes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
