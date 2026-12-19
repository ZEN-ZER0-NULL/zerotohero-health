import { describe, it, expect, vi, beforeEach } from 'vitest'

// Gerät und Server nachgebildet: pull legt den Stand des Servers aufs Gerät, read liest das Gerät.
// Der Abgleich lässt sich anhalten, um einen langsamen Server nachzustellen.
const device: Record<string, { date: string; value: number }[]> = {}
let server: Record<string, { date: string; value: number }[]> = {}
let pulls: string[][] = []
let hold: Promise<void> | null = null
vi.mock('../../src/lib/metrics.svelte', () => ({
  pullCoreMetrics: async (keys: string[]) => {
    pulls.push(keys)
    const snapshot = structuredClone(server)
    if (hold) await hold
    for (const k of keys) device[k] = snapshot[k] ?? []
  },
  readLocalCoreMetrics: async (keys: string[]) => {
    const snapshot = Object.fromEntries(keys.map((k) => [k, structuredClone(device[k] ?? [])]))
    await new Promise((r) => setTimeout(r, 5))
    return snapshot
  },
}))
vi.mock('../../src/lib/modules.svelte', () => ({ active: () => ({ mods: [] }) }))
import { coreMetrics, loadCoreMetrics } from '../../src/lib/coremetrics.svelte'

const W = 'core.gewicht_kg'

beforeEach(() => {
  for (const k of Object.keys(device)) delete device[k]
  server = {}
  pulls = []
  hold = null
  coreMetrics.points = {}
})

describe('Kennzahlen für Kalender und Bericht', () => {
  it('ein früher gestartetes Lesen überschreibt den späteren Abgleich nicht', async () => {
    server = { [W]: [{ date: '2026-12-14', value: 80 }] }
    const stale = loadCoreMetrics(false)
    const sync = loadCoreMetrics(true)
    await Promise.all([sync, stale])
    expect(coreMetrics.points[W]).toEqual([{ date: '2026-12-14', value: 80 }])
  })

  it('ein langsamer Abgleich hält das Lesen vom Gerät nicht auf', async () => {
    // Gerät hat einen alten Teilstand, der Server antwortet lange nicht
    device[W] = [{ date: '2026-12-08', value: 81 }]
    server = { [W]: [{ date: '2026-12-08', value: 81 }, { date: '2026-12-10', value: 80.6 }] }
    let release!: () => void
    hold = new Promise((r) => (release = r))
    const sync = loadCoreMetrics(true)
    // inzwischen kommt der neue Stand auf anderem Weg aufs Gerät (z. B. ein anderer Abgleich)
    device[W] = server[W]
    await loadCoreMetrics(false)
    expect(coreMetrics.points[W]).toHaveLength(2)
    release()
    await sync
    expect(coreMetrics.points[W]).toHaveLength(2)
  })

  it('holt alle benötigten Kennzahlen in einer Anfrage', async () => {
    await loadCoreMetrics(true)
    expect(pulls).toEqual([[W]])
  })
})
