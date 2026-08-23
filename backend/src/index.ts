import { createApp } from './app.js'
import { config } from './config.js'
import { waitForDatabase } from './db.js'

const app = createApp()

await waitForDatabase()

app.listen(config.port, () => {
  console.log(`API listening on port ${config.port}`)
})
