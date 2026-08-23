import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development'

dotenv.config({ path: path.join(root, envFile) })

if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('sslmode=')) {
  const url = process.env.DATABASE_URL
  const needsSsl = process.env.NODE_ENV === 'production' || url.includes('rds.amazonaws.com')
  if (needsSsl) {
    process.env.DATABASE_URL = `${url}${url.includes('?') ? '&' : '?'}sslmode=no-verify`
  }
}

const args = process.argv.slice(2)
const migrateArgs = args.length > 0 ? args : ['up']
const retries = Number(process.env.MIGRATE_RETRIES ?? 30)
const delayMs = Number(process.env.MIGRATE_RETRY_MS ?? 2000)

function runOnce() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(root, 'node_modules/node-pg-migrate/bin/node-pg-migrate.js'), ...migrateArgs],
      {
        cwd: root,
        stdio: 'inherit',
        env: process.env,
      },
    )

    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`node-pg-migrate exited with code ${code ?? 1}`))
    })
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

for (let attempt = 1; attempt <= retries; attempt += 1) {
  try {
    await runOnce()
    process.exit(0)
  } catch (error) {
    console.error(`Migration attempt ${attempt}/${retries} failed: ${error instanceof Error ? error.message : error}`)
    if (attempt === retries) process.exit(1)
    await sleep(delayMs)
  }
}
