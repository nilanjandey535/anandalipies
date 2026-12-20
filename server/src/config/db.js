import pg from 'pg'

import { env } from './env.js'

const { Pool } = pg

// Neon (and most hosted Postgres) require TLS; local Postgres usually does not.
const isLocal = /localhost|127\.0\.0\.1/.test(env.databaseUrl)

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  ssl: isLocal ? false : { rejectUnauthorized: false },
})

// A pooled client can emit errors while idle (e.g. the network drops).
// Log them instead of letting them crash the process.
pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message)
})

export function query(text, params) {
  return pool.query(text, params)
}

export function closePool() {
  return pool.end()
}
