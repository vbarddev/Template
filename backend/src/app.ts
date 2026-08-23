import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config.js'
import { healthRouter } from './routes/health.js'
import { meRouter } from './routes/me.js'
import { notesRouter } from './routes/notes.js'
import './types.js'

export function createApp() {
  const app = express()

  if (config.nodeEnv === 'production') {
    app.set('trust proxy', 1)
  }

  app.use(helmet())
  app.use(cors({ origin: config.corsOrigins, credentials: true }))
  app.use(express.json({ limit: '16kb' }))

  app.use('/api', healthRouter)
  app.use('/api', meRouter)
  app.use('/api', notesRouter)

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error(error)
      res.status(500).json({ error: 'Internal server error' })
    },
  )

  return app
}
