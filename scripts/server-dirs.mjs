#!/usr/bin/env node
// Stellt Migrationen und Hooks für PocketBase zusammen: Kern (backend/) plus Server-Teil jedes
// Moduls (modules/<id>/server/). Module sind Ordner im Repo und werden beim Bauen eingebunden
// (Regel 1, Entscheidung 26).
//
//   modules/<id>/server/migrations/*.js  ->  <out>/migrations/
//   modules/<id>/server/hooks/*.pb.js    ->  <out>/hooks/
//   modules/<id>/server/lib/*.js         ->  <out>/hooks/<id>/   (require(`${__hooks}/<id>/datei.js`))
//
// Aufruf: node scripts/server-dirs.mjs <ausgabeordner>
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import { join, dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")

/** Gibt { migrations, hooks } zurück. Prüft, dass Migrationen eindeutige Namen haben. */
export function assembleServer(out, root = ROOT) {
  const migrations = join(out, "migrations")
  const hooks = join(out, "hooks")
  rmSync(migrations, { recursive: true, force: true })
  rmSync(hooks, { recursive: true, force: true })
  mkdirSync(migrations, { recursive: true })
  cpSync(join(root, "backend/pb_migrations"), migrations, { recursive: true })
  cpSync(join(root, "backend/pb_hooks"), hooks, { recursive: true })

  const modulesDir = join(root, "modules")
  const seen = new Set(readdirSync(migrations))
  const dirs = existsSync(modulesDir) ? readdirSync(modulesDir, { withFileTypes: true }).filter((d) => d.isDirectory()) : []
  for (const d of dirs.map((x) => x.name).sort()) {
    const server = join(modulesDir, d, "server")
    if (!existsSync(server)) continue
    const mig = join(server, "migrations")
    if (existsSync(mig)) {
      for (const f of readdirSync(mig).filter((f) => f.endsWith(".js"))) {
        if (seen.has(f)) throw new Error(`Migration ${f} gibt es doppelt (Modul ${d}).`)
        if (!f.includes(`_${d}_`)) throw new Error(`Migration ${f} im Modul ${d} muss „_${d}_“ im Namen tragen.`)
        seen.add(f)
        cpSync(join(mig, f), join(migrations, f))
      }
    }
    const hk = join(server, "hooks")
    if (existsSync(hk)) {
      for (const f of readdirSync(hk).filter((f) => f.endsWith(".pb.js"))) {
        if (!f.startsWith(`${d}`)) throw new Error(`Hook-Datei ${f} im Modul ${d} muss mit „${d}“ beginnen.`)
        cpSync(join(hk, f), join(hooks, f))
      }
    }
    const lib = join(server, "lib")
    if (existsSync(lib)) cpSync(lib, join(hooks, d), { recursive: true })
  }
  return { migrations, hooks }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2]
  if (!out) {
    console.error("Aufruf: node scripts/server-dirs.mjs <ausgabeordner>")
    process.exit(1)
  }
  const r = assembleServer(resolve(out))
  console.log(`Server-Dateien in ${resolve(out)}: ${readdirSync(r.migrations).length} Migrationen.`)
}
