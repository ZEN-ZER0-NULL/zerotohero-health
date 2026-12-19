import { describe, it, expect, vi } from 'vitest'

// Gerät: erst leer; der Abgleich (refresh) bringt den Wert. Ein Lesen vom Gerät sieht den Stand
// bei seinem Beginn und kann langsamer fertig werden als ein später gestarteter Abgleich.
let synced = false
vi.mock('../../src/lib/metrics.svelte', () => ({
  readCoreMetric: async (key: string, opts: { refresh?: boolean }) => {
    const seen = synced || !!opts.refresh
    await new Promise((r) => setTimeout(r, opts.refresh ? 10 : 30))
    if (opts.refresh) synced = true
    return seen && key === 'core.gewicht_kg' ? [{ date: '2026-12-14', value: 80 }] : []
  },
}))
vi.mock('../../src/lib/modules.svelte', () => ({ active: () => ({ mods: [] }) }))
import { coreMetrics, loadCoreMetrics } from '../../src/lib/coremetrics.svelte'

describe('Kennzahlen für Kalender und Bericht', () => {
  it('ein früher gestartetes Lesen überschreibt den späteren Abgleich nicht', async () => {
    const sync = loadCoreMetrics(true)
    const stale = loadCoreMetrics(false)
    await Promise.all([sync, stale])
    expect(coreMetrics.points['core.gewicht_kg']).toEqual([{ date: '2026-12-14', value: 80 }])
  })
})
