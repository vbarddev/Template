import { createApp } from './app.js'
import { config } from './config.js'
import { waitForDatabase } from './db.js'

const app = createApp()

await waitForDatabase()

app.listen(config.port, '0.0.0.0', () => {
  console.log(`API listening on port ${config.port}`)
})
