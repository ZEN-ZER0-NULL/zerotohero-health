import { describe, it, expect, vi } from 'vitest'

// Gerät mit Kennzahlen zweier Personen; pull wird nur mitgeschnitten.
const calls: { filter?: string; prune?: (r: Record<string, unknown>) => boolean }[] = []
const rows = [
  { id: '1', user: 'u1', key: 'core.gewicht_kg', date: '2026-12-10', value: 80.6, changed: 1 },
  { id: '2', user: 'u1', key: 'core.gewicht_kg', date: '2026-12-08', value: 81, changed: 1 },
  { id: '3', user: 'u1', key: 'ernaehrung.kcal', date: '2026-12-08', value: 1800, changed: 1 },
  { id: '4', user: 'u2', key: 'core.gewicht_kg', date: '2026-12-08', value: 70, changed: 1 },
  { id: '5', user: 'u1', key: 'bewegung.minuten', date: '2026-12-09', value: 30, changed: 1 },
]
vi.mock('../../src/lib/sync.svelte', () => ({
  engine: {
    list: async () => rows,
    pull: async (_c: string, filter?: string, prune?: (r: Record<string, unknown>) => boolean) => void calls.push({ filter, prune }),
  },
}))
vi.mock('../../src/lib/auth.svelte', () => ({ auth: { user: { id: 'u1' } } }))
vi.mock('../../src/lib/modules.svelte', () => ({ active: () => ({ mods: [] }), installed: [] }))
import { pullCoreMetrics, readLocalCoreMetrics } from '../../src/lib/metrics.svelte'

describe('Kennzahlen des Kerns gesammelt', () => {
  it('holt mehrere Schlüssel in einer Anfrage und räumt nur diese auf', async () => {
    await pullCoreMetrics(['core.gewicht_kg', 'ernaehrung.kcal'])
    expect(calls).toHaveLength(1)
    expect(calls[0].filter).toBe('user = "u1" && (key = "core.gewicht_kg" || key = "ernaehrung.kcal")')
    const prune = calls[0].prune!
    expect(prune({ user: 'u1', key: 'ernaehrung.kcal' })).toBe(true)
    expect(prune({ user: 'u1', key: 'bewegung.minuten' })).toBe(false)
    expect(prune({ user: 'u2', key: 'core.gewicht_kg' })).toBe(false)
  })

  it('liest das Gerät je Schlüssel, nur eigene Werte, nach Datum', async () => {
    const out = await readLocalCoreMetrics(['core.gewicht_kg', 'ernaehrung.kcal', 'ernaehrung.wasser_ml'])
    expect(out).toEqual({
      'core.gewicht_kg': [{ date: '2026-12-08', value: 81 }, { date: '2026-12-10', value: 80.6 }],
      'ernaehrung.kcal': [{ date: '2026-12-08', value: 1800 }],
      'ernaehrung.wasser_ml': [],
    })
  })
})
