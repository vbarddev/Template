import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'

export const meRouter = Router()

meRouter.get('/me', requireAuth, (req, res) => {
  res.json({
    sub: req.user?.sub,
    username: req.user?.preferred_username,
    email: req.user?.email,
    name: req.user?.name,
  })
})
