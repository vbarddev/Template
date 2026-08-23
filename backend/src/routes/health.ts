import { Router } from 'express'
import { config } from '../config.js'
import { pool } from '../db.js'

export const healthRouter = Router()

async function checkDatabase(): Promise<{ ok: boolean; noteCount: number | null }> {
  try {
    const result = await pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM notes')
    return { ok: true, noteCount: result.rows[0]?.count ?? 0 }
  } catch {
    return { ok: false, noteCount: null }
  }
}

async function checkAuthProvider(): Promise<boolean> {
  try {
    const response = await fetch(config.keycloak.jwksUri, {
      signal: AbortSignal.timeout(2500),
    })
    return response.ok
  } catch {
    return false
  }
}

healthRouter.get('/live', (_req, res) => {
  res.status(200).json({ ok: true })
})

healthRouter.get('/health', async (_req, res) => {
  const [database, authProvider] = await Promise.all([checkDatabase(), checkAuthProvider()])

  const body = {
    api: true,
    database: database.ok,
    authProvider,
    noteCount: database.noteCount,
  }

  res.status(database.ok ? 200 : 503).json(body)
})
