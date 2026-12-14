import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

// Regel 3: Kein Modul greift auf Tabellen oder Code eines anderen Moduls zu; Austausch nur über
// die Kennzahlen des Kerns (Schlüssel mit Punkt, z. B. bewegung.verbrauch_kcal). Der Test liest
// den Quelltext jedes Moduls (Web-App, Server, Migrationen, Tests) und sucht nach Tabellennamen
// (`<modul>_…`), Imports (`../<modul>/`) und Hook-Pfaden (`${__hooks}/<modul>/`) anderer Module.
const root = join(import.meta.dirname, '../../../modules')
const modules = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((m) => {
    try {
      return statSync(join(root, m, 'modul.ts')).isFile()
    } catch {
      return false
    }
  })

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name)
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : files(p)
    return /\.(ts|js|mjs|svelte)$/.test(d.name) ? [p] : []
  })
}

/** Stellen im Quelltext von `own`, die auf das Modul `other` zeigen. */
function foreignUses(source: string, other: string): string[] {
  const patterns = [
    new RegExp(`\\b${other}_[a-z0-9_]+`, 'g'), // Tabelle, z. B. ernaehrung_entries
    new RegExp(`\\.\\./${other}/`, 'g'), // Import aus dem Ordner des Moduls
    new RegExp(`__hooks\\}/${other}/`, 'g'), // Server-Code des Moduls
  ]
  return patterns.flatMap((re) => [...source.matchAll(re)].map((m) => m[0]))
}

describe('Grenzen zwischen Modulen (Regel 3)', () => {
  it('es gibt mindestens zwei Module zu prüfen', () => {
    expect(modules).toEqual(expect.arrayContaining(['ernaehrung', 'bewegung']))
  })

  it('erkennt Tabellen, Imports und Hook-Pfade, aber keine Kennzahlen', () => {
    expect(foreignUses('engine.list("ernaehrung_entries")', 'ernaehrung')).toEqual(['ernaehrung_entries'])
    expect(foreignUses("import x from '../ernaehrung/plan'", 'ernaehrung')).toEqual(['../ernaehrung/'])
    expect(foreignUses('require(`${__hooks}/ernaehrung/metrics.js`)', 'ernaehrung')).toEqual(['__hooks}/ernaehrung/'])
    expect(foreignUses("readMetric('ernaehrung', 'bewegung.verbrauch_kcal')", 'bewegung')).toEqual([])
  })

  for (const own of modules) {
    it(`${own} nutzt keine Tabellen und keinen Code anderer Module`, () => {
      const found: string[] = []
      for (const f of files(join(root, own))) {
        const src = readFileSync(f, 'utf8')
        for (const other of modules) if (other !== own) for (const hit of foreignUses(src, other)) found.push(`${relative(root, f)}: ${hit}`)
      }
      expect(found).toEqual([])
    })
  }
})
