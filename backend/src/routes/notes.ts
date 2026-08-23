import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../middleware/auth.js'

type NoteRow = {
  id: number
  content: string
  user_name: string | null
  created_at: Date
}

export const notesRouter = Router()

notesRouter.get('/notes', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query<NoteRow>(
      `SELECT id, content, user_name, created_at
       FROM notes
       WHERE user_sub = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user?.sub],
    )

    res.json(
      result.rows.map((row) => ({
        id: row.id,
        content: row.content,
        userName: row.user_name,
        createdAt: row.created_at.toISOString(),
      })),
    )
  } catch (error) {
    next(error)
  }
})

notesRouter.post('/notes', requireAuth, async (req, res, next) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : ''
    if (!content || content.length > 1000) {
      res.status(400).json({ error: 'content must be 1-1000 characters' })
      return
    }

    const userName = req.user?.preferred_username ?? req.user?.email ?? 'user'
    const result = await pool.query<NoteRow>(
      `INSERT INTO notes (user_sub, user_name, content)
       VALUES ($1, $2, $3)
       RETURNING id, content, user_name, created_at`,
      [req.user?.sub, userName, content],
    )

    const row = result.rows[0]
    if (!row) {
      res.status(500).json({ error: 'Failed to create note' })
      return
    }

    res.status(201).json({
      id: row.id,
      content: row.content,
      userName: row.user_name,
      createdAt: row.created_at.toISOString(),
    })
  } catch (error) {
    next(error)
  }
})
