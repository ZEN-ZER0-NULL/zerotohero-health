// Prüft alle Module in modules/ und schreibt den Kennzahlen-Katalog für den Server.
// Aufruf: node scripts/modules.ts [--check]
//   ohne Option: backend/pb_hooks/lib/registry.js neu schreiben
//   --check:     nur prüfen, ob die Datei aktuell ist (für die CI)
// Bricht mit Fehler ab, wenn eine Beschreibung ungültig ist.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { validateModules, metricCatalog, reminderCatalog, RegistryError, type ModuleDescription } from '../src/lib/registry.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const modulesDir = join(root, 'modules')
const out = join(root, 'backend/pb_hooks/lib/registry.js')

export async function loadModules(dir: string): Promise<{ folder: string; description: ModuleDescription }[]> {
  if (!existsSync(dir)) return []
  const folders = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  const mods = []
  for (const folder of folders) {
    const file = join(dir, folder, 'modul.ts')
    if (!existsSync(file)) throw new RegistryError([`Modul „${folder}“: modul.ts fehlt.`])
    const m = await import(pathToFileURL(file).href)
    mods.push({ folder, description: m.default as ModuleDescription })
  }
  return mods
}

export function renderCatalog(mods: ModuleDescription[]): string {
  return `// Automatisch erzeugt aus modules/*/modul.ts (web/scripts/modules.ts). Nicht bearbeiten.
// metrics: Kennzahlen, die jedes Modul in core_metrics schreiben darf.
// reminders: Erinnerungen der Module für den Versand per Push.
module.exports = {
  metrics: ${JSON.stringify(metricCatalog(mods), null, 2)},
  reminders: ${JSON.stringify(reminderCatalog(mods), null, 2)},
}
`
}

async function main() {
  const dir = process.env.ZTH_MODULES_DIR || modulesDir
  try {
    const mods = validateModules(await loadModules(dir), (folder, c) => existsSync(join(dir, folder, `${c}.svelte`)))
    const text = renderCatalog(mods)
    if (process.argv.includes('--check')) {
      if (!existsSync(out) || readFileSync(out, 'utf8') !== text) {
        console.error('backend/pb_hooks/lib/registry.js ist veraltet. Bitte `npm run modules` im Ordner web ausführen.')
        process.exit(1)
      }
    } else {
      writeFileSync(out, text)
    }
    console.log(`Modul-Register: ${mods.length} Modul(e) geprüft.`)
  } catch (err) {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
