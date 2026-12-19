import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import {
  validateModules,
  availableModules,
  menuEntries,
  dashboardTiles,
  tilesIn,
  tileSpans,
  metricCatalog,
  mayReadMetric,
  RegistryError,
  type ModuleDescription,
  reminderDefs,
  reminderCatalog,
  streakDefs,
} from '../../src/lib/registry'
import { loadModules, renderCatalog } from '../../scripts/modules'
import testmodul from '../fixtures/modules/testmodul/modul'

const fixtures = join(__dirname, '../fixtures/modules')
const hasFile = (folder: string, c: string) => existsSync(join(fixtures, folder, `${c}.svelte`))
const mod = (over: Partial<ModuleDescription> = {}): ModuleDescription => ({ ...testmodul, ...over })

function problems(fn: () => unknown): string[] {
  try {
    fn()
  } catch (e) {
    if (e instanceof RegistryError) return e.problems
    throw e
  }
  return []
}

describe('Modul-Register mit Testmodul', () => {
  const mods = validateModules([{ folder: 'testmodul', description: testmodul }], hasFile)

  it('erscheint im Menü', () => {
    expect(menuEntries(mods)).toEqual([{ module: 'testmodul', accent: 'green', label: 'Test', icon: 'M5 12h14', page: 'Seite' }])
  })
  it('erscheint auf dem Dashboard', () => {
    expect(dashboardTiles(mods)).toEqual([{ module: 'testmodul', accent: 'green', tile: { id: 'heute', title: 'Test heute', component: 'Kachel' } }])
    // eigene Farbe der Kachel geht vor der Modulfarbe
    expect(dashboardTiles([mod({ tiles: [{ id: 'w', title: 'W', component: 'Kachel', accent: 'sky' }] })])[0].accent).toBe('sky')
  })
  it('Kacheln nach Bereich: „today“ oben, sonst nach „Fortschritt“ (Plan: Dashboard)', () => {
    const tiles = dashboardTiles([
      mod({ id: 'a', tiles: [{ id: 'budget', title: 'Budget', component: 'Kachel', area: 'today' }, { id: 'woche', title: 'Woche', component: 'Kachel' }] }),
      mod({ id: 'b', tiles: [{ id: 'training', title: 'Training', component: 'Kachel', area: 'today' }] }),
    ])
    expect(tilesIn(tiles, 'today').map((t) => t.tile.id)).toEqual(['budget', 'training'])
    expect(tilesIn(tiles, 'more').map((t) => t.tile.id)).toEqual(['woche'])
    // Reihenfolge über Module hinweg mit order (Entscheidung 47): Training vor Budget, Budget vor Wasser
    const ordered = dashboardTiles([
      mod({ id: 'a', tiles: [
        { id: 'ziel', title: 'Ziel', component: 'Kachel', area: 'goal' },
        { id: 'budget', title: 'Budget', component: 'Kachel', area: 'today', size: 'wide', order: 20 },
        { id: 'wasser', title: 'Wasser', component: 'Kachel', area: 'today', order: 30 },
        { id: 'extra', title: 'Extra', component: 'Kachel', area: 'today' },
      ] }),
      mod({ id: 'b', tiles: [{ id: 'training', title: 'Training', component: 'Kachel', area: 'today', order: 10 }] }),
    ])
    expect(tilesIn(ordered, 'goal').map((t) => t.tile.id)).toEqual(['ziel'])
    const today = tilesIn(ordered, 'today')
    expect(today.map((t) => t.tile.id)).toEqual(['training', 'budget', 'wasser', 'extra'])
    // halbe Kachel ohne Nachbarn in der Zeile nimmt die ganze Zeile, zwei halbe teilen sich eine
    expect(tileSpans(today)).toEqual(['full', 'full', 'half', 'half'])
    expect(tileSpans(today.slice(0, 3))).toEqual(['full', 'full', 'full'])
    expect(problems(() => validateModules([{ folder: 'testmodul', description: mod({ tiles: [{ id: 'x', title: 'X', component: 'Kachel', order: -1 }] }) }]))).toEqual([
      'Modul „testmodul“: Kachel „x“ hat eine ungültige Reihenfolge.',
    ])
    expect(problems(() => validateModules([{ folder: 'testmodul', description: mod({ tiles: [{ id: 'x', title: 'X', component: 'Kachel', area: 'oben' as 'today' }] }) }]))).toEqual([
      'Modul „testmodul“: Kachel „x“ hat einen unbekannten Bereich „oben“.',
    ])
    expect(problems(() => validateModules([{ folder: 'testmodul', description: mod({ tiles: [{ id: 'x', title: 'X', component: 'Kachel', size: 'riesig' as 'wide' }] }) }]))).toEqual([
      'Modul „testmodul“: Kachel „x“ hat eine unbekannte Breite „riesig“.',
    ])
    expect(problems(() => validateModules([{ folder: 'testmodul', description: mod({ tiles: [{ id: 'x', title: 'X', component: 'Kachel', accent: 'pink' as 'sky' }] }) }]))).toEqual([
      'Modul „testmodul“: Kachel „x“ hat eine Farbe außerhalb der Palette.',
    ])
  })
  it('abgeschaltet: weder im Menü noch auf dem Dashboard', () => {
    const off = availableModules(mods, new Set(['testmodul']))
    expect(menuEntries(off)).toEqual([])
    expect(dashboardTiles(off)).toEqual([])
  })
  it('ohne Module: leeres Menü und leeres Dashboard', () => {
    const none = validateModules([])
    expect(menuEntries(none)).toEqual([])
    expect(dashboardTiles(none)).toEqual([])
  })
  it('Katalog für den Server', () => {
    expect(metricCatalog(mods)).toEqual({ testmodul: ['testmodul.wert'] })
    expect(renderCatalog(mods)).toContain('"testmodul.wert"')
  })
})

describe('Prüfung der Beschreibung', () => {
  it('doppelte id', () => {
    const p = problems(() => validateModules([{ folder: 'testmodul', description: mod() }, { folder: 'testmodul', description: mod() }]))
    expect(p.join('\n')).toMatch(/doppelt/)
  })
  it('id passt nicht zum Ordner, reservierte id', () => {
    expect(problems(() => validateModules([{ folder: 'anders', description: mod() }])).join('\n')).toMatch(/Ordnernamen/)
    expect(problems(() => validateModules([{ folder: 'core', description: mod({ id: 'core' }) }])).join('\n')).toMatch(/reserviert/)
  })
  it('Kennzahl ohne eigenen Modulnamen', () => {
    const p = problems(() => validateModules([{ folder: 'testmodul', description: mod({ provides: [{ key: 'bewegung.x', label: 'x', unit: '' }] }) }]))
    expect(p.join('\n')).toMatch(/muss mit „testmodul\.“ beginnen/)
  })
  it('Streak: nur eigene Kennzahlen, gültiger Zeitraum und Joker', () => {
    const own = mod().provides[0].key
    const ok = (streak: ModuleDescription['streak']) => problems(() => validateModules([{ folder: 'testmodul', description: mod({ streak }) }]))
    expect(ok({ label: 'Tage', key: own, period: 'day' })).toEqual([])
    expect(ok({ label: 'Wochen', key: own, period: 'week', goalKey: own, joker: { short: 1, every: 4 } })).toEqual([])
    expect(ok({ label: 'x', key: 'bewegung.minuten', period: 'day' }).join('\n')).toMatch(/nicht liefert/)
    expect(ok({ label: 'x', key: own, period: 'week', goalKey: 'x.y' }).join('\n')).toMatch(/Wochenziel/)
    expect(ok({ label: 'x', key: own, period: 'week', goalKey: own, joker: { short: 0, every: 4 } }).join('\n')).toMatch(/Joker/)
    expect(ok({ label: '', key: own, period: 'month' } as never).join('\n')).toMatch(/Bezeichnung[\s\S]*Zeitraum/)
  })
  it('Streak: mehrere je Modul, ab der zweiten mit eindeutiger Kennung', () => {
    const own = mod().provides[0].key
    const ok = (streak: ModuleDescription['streak']) => problems(() => validateModules([{ folder: 'testmodul', description: mod({ streak }) }])).join('\n')
    const day = { label: 'Tage', key: own, period: 'day' } as const
    expect(ok([day, { ...day, id: 'kochen' }])).toBe('')
    expect(ok([day, day])).toMatch(/Kennung/)
    expect(ok([day, { ...day, id: 'a' }, { ...day, id: 'a' }])).toMatch(/doppelt/)
    const defs = streakDefs([mod({ streak: [day, { ...day, id: 'kochen' }] })])
    expect(defs.map((d) => d.streak.id ?? '')).toEqual(['', 'kochen'])
  })
  it('Wochenbericht: nur eigene Kennzahlen, bekannte Rechnung', () => {
    const own = mod().provides[0].key
    const p = (report: ModuleDescription['report']) => problems(() => validateModules([{ folder: 'testmodul', description: mod({ report }) }])).join('\n')
    expect(p([{ label: 'Tage', key: own, agg: 'days', goalKey: own }, { label: 'Schnitt', key: own, agg: 'avg', unit: 'x' }])).toBe('')
    expect(p([{ label: 'x', key: 'ernaehrung.kcal', agg: 'sum' }])).toMatch(/nicht liefert/)
    expect(p([{ label: 'x', key: own, agg: 'max' } as never])).toMatch(/unbekannter Rechnung/)
  })
  it('Erinnerungen: eigene Kennzahl, Uhrzeit HH:MM, Titel und Text, Schlüssel modul.id', () => {
    const own = mod().provides[0].key
    const r = (over = {}) => ({ id: 'abend', title: 'Abend', text: 'Noch nichts eingetragen.', time: '19:00', unless: own, ...over })
    const p = (reminders: ModuleDescription['reminders']) => problems(() => validateModules([{ folder: 'testmodul', description: mod({ reminders }) }])).join('\n')
    expect(p([r()])).toBe('')
    expect(p([r({ unless: 'ernaehrung.kcal' })])).toMatch(/nicht liefert/)
    expect(p([r({ time: '7:00' })])).toMatch(/HH:MM/)
    expect(p([r({ time: '24:00' })])).toMatch(/HH:MM/)
    expect(p([r({ text: '' })])).toMatch(/Titel und Text/)
    expect(p([r({ text: 'x'.repeat(161) })])).toMatch(/höchstens 160/)
    expect(p([r(), r()])).toMatch(/doppelt/)
    expect(p([r({ id: 'Abend!' })])).toMatch(/ungültig/)
    const mods = validateModules([{ folder: 'testmodul', description: mod({ reminders: [r()] }) }])
    expect(reminderDefs(mods).map((d) => d.key)).toEqual(['testmodul.abend'])
    expect(reminderCatalog(mods)).toEqual({ 'testmodul.abend': { module: 'testmodul', title: 'Abend', text: 'Noch nichts eingetragen.', time: '19:00', unless: own } })
    expect(renderCatalog(mods)).toContain('"testmodul.abend"')
  })
  it('gelesene Kennzahl, die kein Modul liefert', () => {
    // Kennzahlen des Kerns darf jedes Modul lesen
    expect(problems(() => validateModules([{ folder: 'testmodul', description: mod({ reads: ['core.gewicht_kg'] }) }]))).toEqual([])
    const p = problems(() => validateModules([{ folder: 'testmodul', description: mod({ reads: ['schlaf.dauer_min'] }) }]))
    expect(p.join('\n')).toMatch(/liest „schlaf\.dauer_min“/)
  })
  it('gelesene Kennzahl eines anderen Moduls ist erlaubt', () => {
    const b = mod({ id: 'zwei', provides: [], reads: ['testmodul.wert'], menu: undefined, tiles: [] })
    expect(validateModules([{ folder: 'testmodul', description: mod() }, { folder: 'zwei', description: b }]).map((m) => m.id)).toEqual(['testmodul', 'zwei'])
  })
  it('Farbe außerhalb der Palette, falsche Version', () => {
    const p = problems(() => validateModules([{ folder: 'testmodul', description: mod({ accent: 'pink' as never, version: '1' }) }]))
    expect(p.join('\n')).toMatch(/Palette/)
    expect(p.join('\n')).toMatch(/X\.Y\.Z/)
  })
})

describe('Prüfung beim Bauen (scripts/modules.ts)', () => {
  it('lädt die Module aus dem Ordner und meldet alle Fehler', async () => {
    const loaded = await loadModules(fixtures)
    expect(loaded.map((m) => m.folder)).toEqual(['kaputt', 'testmodul'])
    const p = problems(() => validateModules(loaded, hasFile))
    expect(p).toHaveLength(3)
    expect(p.join('\n')).toMatch(/GibtEsNicht\.svelte“ fehlt/)
    expect(p.join('\n')).toMatch(/anderes\.wert/)
    expect(p.join('\n')).toMatch(/schlaf\.dauer_min/)
  })
  it('fehlende Komponente wird erkannt', () => {
    const p = problems(() => validateModules([{ folder: 'testmodul', description: mod({ menu: { label: 'T', icon: '', page: 'Fehlt' } }) }], hasFile))
    expect(p.join('\n')).toMatch(/Fehlt\.svelte“ fehlt/)
  })
})

describe('Kennzahlen lesen', () => {
  it('nur angegebene oder eigene Kennzahlen', () => {
    const mods = [mod({ reads: ['core.gewicht_kg'] })]
    expect(mayReadMetric(mods, 'testmodul', 'core.gewicht_kg')).toBe(true)
    expect(mayReadMetric(mods, 'testmodul', 'testmodul.wert')).toBe(true)
    expect(mayReadMetric(mods, 'testmodul', 'bewegung.verbrauch_kcal')).toBe(false)
    expect(mayReadMetric(mods, 'unbekannt', 'core.gewicht_kg')).toBe(false)
  })
})
