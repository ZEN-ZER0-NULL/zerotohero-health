// Testserver für die Browser-Tests: frische PocketBase mit gebauter Web-App (dist).
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assembleServer } from '../../../scripts/server-dirs.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const PB = process.env.PB_BIN || 'pocketbase'
const PORT = Number(process.env.E2E_PORT || 8099)
const dir = mkdtempSync(join(tmpdir(), 'zth-e2e-'))
const server = assembleServer(join(dir, 'server'), root)
const args = [
  '--dir', join(dir, 'data'),
  '--migrationsDir', server.migrations,
  '--hooksDir', server.hooks,
  '--publicDir', join(root, 'web/dist'),
]

// Ersatz für Open Food Facts: die Tests schicken keine Anfragen ins Internet
const off = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json')
  if (/product\/4000000000001\.json/.test(req.url || '')) {
    return res.end(JSON.stringify({
      status: 1,
      product: {
        product_name_de: 'Haferdrink', brands: 'Testmarke', quantity: '1 l', nutriscore_grade: 'b',
        nutriments: { 'energy-kcal_100g': 46, proteins_100g: 1, fat_100g: 1.5, carbohydrates_100g: 6.7, sugars_100g: 3.3, fiber_100g: 0.8, salt_100g: 0.1 },
        ingredients_analysis_tags: ['en:vegan', 'en:vegetarian'],
      },
    }))
  }
  // Textsuche: „skyr“ findet ein Produkt, alles andere nichts
  if ((req.url || '').startsWith('/cgi/search.pl')) {
    const terms = new URL(req.url || '', 'http://x').searchParams.get('search_terms')
    const products = terms === 'skyr'
      ? [{ code: '4000000000021', product_name_de: 'Skyr Natur', brands: 'Testmolkerei', quantity: '450 g', nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, fat_100g: 0.2, carbohydrates_100g: 4 } }]
      : []
    return res.end(JSON.stringify({ count: products.length, products }))
  }
  res.statusCode = 404
  res.end(JSON.stringify({ status: 0 }))
})
await new Promise((r) => off.listen(0, '127.0.0.1', r))
// Ersatz für den Push-Dienst des Browsers (Port E2E_PORT + 1): nimmt Push an, GET /__received listet sie
const pushed = []
const pushService = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/__received') {
    res.setHeader('Content-Type', 'application/json')
    return res.end(JSON.stringify(pushed))
  }
  pushed.push({ path: req.url, authorization: req.headers.authorization || '' })
  res.statusCode = 201
  res.end()
})
await new Promise((r) => pushService.listen(PORT + 1, '127.0.0.1', r))
const env = {
  ...process.env,
  ZTH_OPEN_SIGNUP: 'true',
  ZTH_OFF_URL: `http://127.0.0.1:${off.address().port}`,
  // Erinnerungen: nur der Test-Push-Dienst, Versand nur von Hand mit künstlicher Uhr
  ZTH_PUSH_HOSTS: `http://127.0.0.1:${PORT + 1}`,
  ZTH_PUSH_CRON: 'off',
}
execFileSync(PB, ['migrate', 'up', ...args], { stdio: 'ignore', env })
execFileSync(PB, ['superuser', 'upsert', 'admin@example.test', 'admin-passwort-123', ...args], { stdio: 'ignore' })
const proc = spawn(PB, ['serve', '--http', `127.0.0.1:${PORT}`, '--automigrate=false', ...args], {
  env,
  stdio: 'inherit',
})
process.on('SIGTERM', () => proc.kill())
proc.on('exit', () => (off.close(), pushService.close()))
process.on('SIGINT', () => proc.kill())
proc.on('exit', () => process.exit(0))
