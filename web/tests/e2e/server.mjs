// Testserver für die Browser-Tests: frische PocketBase mit gebauter Web-App (dist).
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const PB = process.env.PB_BIN || 'pocketbase'
const PORT = Number(process.env.E2E_PORT || 8099)
const dir = mkdtempSync(join(tmpdir(), 'zth-e2e-'))
const args = [
  '--dir', dir,
  '--migrationsDir', join(root, 'backend/pb_migrations'),
  '--hooksDir', join(root, 'backend/pb_hooks'),
  '--publicDir', join(root, 'web/dist'),
]

const env = { ...process.env, ZTH_OPEN_SIGNUP: 'true' }
execFileSync(PB, ['migrate', 'up', ...args], { stdio: 'ignore', env })
execFileSync(PB, ['superuser', 'upsert', 'admin@example.test', 'admin-passwort-123', ...args], { stdio: 'ignore' })
const proc = spawn(PB, ['serve', '--http', `127.0.0.1:${PORT}`, '--automigrate=false', ...args], {
  env,
  stdio: 'inherit',
})
process.on('SIGTERM', () => proc.kill())
process.on('SIGINT', () => proc.kill())
proc.on('exit', () => process.exit(0))
