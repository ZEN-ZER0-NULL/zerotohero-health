// Kennzahlen: reine Hilfsfunktionen (Tests: tests/unit/metrics.test.ts).

export type MetricPoint = { date: string; value: number }

/** Letzter Wert bis einschließlich `date` (Liste nach Datum aufsteigend), sonst null. */
export function latest(points: MetricPoint[], date?: string): MetricPoint | null {
  const list = date ? points.filter((p) => p.date <= date) : points
  return list.length ? list[list.length - 1] : null
}
