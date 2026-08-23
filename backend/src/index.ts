import { spawn } from 'node:child_process'
import { createApp } from './app.js'
import { config } from './config.js'
import { waitForDatabase } from './db.js'

const app = createApp()

app.listen(config.port, '0.0.0.0', () => {
  console.log(`API listening on port ${config.port}`)
})

function runMigrations(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/migrate.mjs', 'up'], {
      stdio: 'inherit',
      env: process.env,
    })
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`migrate exited with code ${code ?? 1}`))
    })
    child.on('error', reject)
  })
}

void (async () => {
  await waitForDatabase()
  for (;;) {
    try {
      await runMigrations()
      return
    } catch (error) {
      console.error(error)
      await new Promise((resolve) => setTimeout(resolve, 5000))
    }
  }
})()
