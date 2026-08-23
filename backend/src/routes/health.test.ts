import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

vi.mock('../db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}))

vi.mock('../config.js', async () => {
  const actual = await vi.importActual<typeof import('../config.js')>('../config.js')
  return {
    ...actual,
    config: {
      ...actual.config,
      keycloak: {
        ...actual.config.keycloak,
        jwksUri: 'http://keycloak.test/certs',
      },
    },
  }
})

const fetchMock = vi.fn()
vi.stubGlobal('fetch', fetchMock)

import { pool } from '../db.js'
import { createApp } from '../app.js'

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reports api, database, and auth provider when dependencies respond', async () => {
    vi.mocked(pool.query).mockResolvedValue({ rows: [{ count: 3 }] } as never)
    fetchMock.mockResolvedValue({ ok: true })

    const response = await request(createApp()).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      api: true,
      database: true,
      authProvider: true,
      noteCount: 3,
    })
  })

  it('returns 503 when the database is unavailable', async () => {
    vi.mocked(pool.query).mockRejectedValue(new Error('connect ECONNREFUSED'))
    fetchMock.mockResolvedValue({ ok: false })

    const response = await request(createApp()).get('/api/health')

    expect(response.status).toBe(503)
    expect(response.body.api).toBe(true)
    expect(response.body.database).toBe(false)
    expect(response.body.authProvider).toBe(false)
    expect(response.body.noteCount).toBeNull()
  })

  it('GET /api/live is up without checking dependencies', async () => {
    const response = await request(createApp()).get('/api/live')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ ok: true })
    expect(pool.query).not.toHaveBeenCalled()
  })
})
