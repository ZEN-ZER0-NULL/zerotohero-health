// Kennzahlen für Kalender und Wochenbericht des Kerns, gemeinsam geladen (erst Gerät, dann Server).
import { readCoreMetric, type MetricPoint } from './metrics.svelte'
import { active } from './modules.svelte'
import { reportLines } from './registry'

export const coreMetrics = $state({ points: {} as Record<string, MetricPoint[]> })

/** Alle Schlüssel, die Kalender und Bericht brauchen: Kennzahlen der genutzten Module und das Gewicht. */
export function neededKeys(): string[] {
  const mods = active().mods
  const keys = new Set<string>(['core.gewicht_kg'])
  for (const m of mods) for (const p of m.provides) keys.add(p.key)
  for (const { line } of reportLines(mods)) if (line.goalKey) keys.add(line.goalKey)
  return [...keys]
}

let queue: Promise<void> = Promise.resolve()

/**
 * Kennzahlen neu lesen. Aufrufe laufen nacheinander: Ein früher gestarteter Lauf, der noch vom
 * Gerät liest, darf das Ergebnis eines späteren Abgleichs nicht mit altem Stand überschreiben.
 */
export function loadCoreMetrics(refresh: boolean): Promise<void> {
  const run = queue.then(async () => {
    const out: Record<string, MetricPoint[]> = {}
    for (const k of neededKeys()) out[k] = await readCoreMetric(k, { refresh })
    coreMetrics.points = out
  })
  queue = run.catch(() => {})
  return run
}
