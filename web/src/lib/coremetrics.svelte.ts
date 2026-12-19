// Kennzahlen für Kalender und Wochenbericht des Kerns, gemeinsam geladen (erst Gerät, dann Server).
import { pullCoreMetrics, readLocalCoreMetrics, type MetricPoint } from './metrics.svelte'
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

let reads: Promise<void> = Promise.resolve()

/**
 * Stand des Geräts übernehmen. Lesevorgänge laufen nacheinander in der Reihenfolge ihres Starts:
 * Ein früher gestartetes Lesen darf das Ergebnis eines späteren nicht mit altem Stand überschreiben.
 */
function readLocal(): Promise<void> {
  const run = reads.then(async () => {
    coreMetrics.points = await readLocalCoreMetrics(neededKeys())
  })
  reads = run.catch(() => {})
  return run
}

/**
 * Kennzahlen neu lesen; mit refresh vorher alle in einer Anfrage vom Server holen.
 * Das Holen liegt außerhalb der Reihe: Ein langsamer Abgleich hält das Lesen vom Gerät nicht auf,
 * sonst bliebe ein alter Stand stehen, bis die Antwort des Servers da ist.
 */
export async function loadCoreMetrics(refresh: boolean): Promise<void> {
  if (refresh) await pullCoreMetrics(neededKeys())
  return readLocal()
}
