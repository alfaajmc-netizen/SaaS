import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.NEON_DATABASE_URL || process.env.POSTGRES_URL

if (!connectionString) {
  throw new Error('The connected Neon database URL is not available to this project.')
}

const globalForDatabase = globalThis

export const pool = globalForDatabase.neonPool || new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
})

if (process.env.NODE_ENV !== 'production') globalForDatabase.neonPool = pool

export const db = drizzle(pool, { schema })
