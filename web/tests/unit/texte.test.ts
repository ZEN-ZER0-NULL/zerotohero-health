import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Regel 14: Oberflächentexte stehen pro Modul in texte.ts (Menü, Kacheln und Sicherheitsfragen in modul.ts),
// nicht als feste Wörter in den Komponenten. Gilt für jedes Modul unter modules/.
const root = join(import.meta.dirname, '../../../modules')
const modules = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
const words = /[A-Za-zÄÖÜäöüß]{2,}/

// Ausdrücke in {…} entfernen, auch verschachtelte (z. B. onclick={() => f({ a: 1 })})
function stripExpressions(s: string): string {
  let out = ''
  let depth = 0
  for (const ch of s) {
    if (ch === '{') depth++
    else if (ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0) out += ch
  }
  return out
}

function literals(source: string): string[] {
  const markup = stripExpressions(
    source.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, ''))
  const found: string[] = []
  // Text zwischen Tags
  for (const m of markup.matchAll(/>([^<]+)</g)) {
    const text = m[1]
    if (words.test(text)) found.push(text.trim())
  }
  // Attribute, die Menschen lesen
  for (const m of markup.matchAll(/\b(aria-label|title|placeholder|alt|label)="([^"]*)"/g)) {
    if (words.test(m[2])) found.push(`${m[1]}="${m[2]}"`)
  }
  return found
}

describe('Oberflächentexte an einer Stelle', () => {
  const files = modules.flatMap((m) => readdirSync(join(root, m)).filter((f) => f.endsWith('.svelte')).map((f) => join(m, f)))
  it('findet die Module und Komponenten', () => {
    expect(modules).toContain('ernaehrung')
    expect(files.length).toBeGreaterThan(5)
  })
  for (const m of modules) {
    it(`${m}: texte.ts vorhanden`, () => expect(readdirSync(join(root, m))).toContain('texte.ts'))
  }
  for (const f of files) {
    it(f, () => expect(literals(readFileSync(join(root, f), 'utf8'))).toEqual([]))
  }
  it('erkennt feste Texte', () => {
    expect(literals('<p>Hallo Welt</p><button aria-label="Schließen">✕</button><p>{T.ok} ml</p>')).toEqual(['Hallo Welt', 'ml', 'aria-label="Schließen"'])
  })
})
