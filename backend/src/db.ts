import pg from 'pg'
import { config } from './config.js'

function sslConfig() {
  const url = config.databaseUrl
  if (url.includes('sslmode=disable')) {
    return undefined
  }
  const useSsl =
    config.nodeEnv === 'production' ||
    url.includes('rds.amazonaws.com') ||
    /sslmode=(require|verify|no-verify|prefer)/.test(url)
  if (!useSsl) {
    return undefined
  }
  return { rejectUnauthorized: false }
}

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  connectionTimeoutMillis: 5000,
  ssl: sslConfig(),
})

export async function waitForDatabase(delayMs = 2000): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await pool.query('SELECT 1')
      if (attempt > 1) {
        console.log(`Database ready after ${attempt} attempts`)
      }
      return
    } catch (error) {
      console.error(
        `Database not ready (attempt ${attempt}): ${error instanceof Error ? error.message : error}`,
      )
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }
}
