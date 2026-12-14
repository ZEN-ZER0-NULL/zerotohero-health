// Wochenbericht und Kalender des Kerns: reine Rechnungen aus Kennzahlen (Tests: tests/unit/report.test.ts).
// Beschreibend, nicht wertend (Regel 8). Wochen Mo–So, lokale Tage (Regel 12).
import { addDays, parseDate, weekStart } from './dates'
import type { MetricPoint } from './metrics'
import type { ReportLine } from './registry'

const inWeek = (points: MetricPoint[], start: string) => {
  const end = addDays(start, 6)
  return points.filter((p) => p.date >= start && p.date <= end)
}

export interface ReportValue {
  value: number | null
  goal: number | null
}

/** Wert einer Berichtszeile für die Woche ab `start` (Montag). Ohne Werte null. */
export function reportValue(line: ReportLine, points: MetricPoint[], goals: MetricPoint[], start: string): ReportValue {
  const list = inWeek(points, start)
  const end = addDays(start, 6)
  const goal = line.goalKey ? ([...goals].filter((g) => g.date <= end).sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1)?.value ?? null) : null
  if (line.agg === 'days') return { value: new Set(list.map((p) => p.date)).size, goal }
  if (!list.length) return { value: null, goal }
  const sum = list.reduce((s, p) => s + p.value, 0)
  return { value: line.agg === 'sum' ? sum : sum / list.length, goal }
}

/** Gewicht: Mittel der Woche und Veränderung zum Mittel der Vorwoche (wie docs/berechnungen.md, Gewichtsverlauf). */
export function weightWeek(points: MetricPoint[], start: string): { avg: number | null; change: number | null } {
  const avg = (s: string) => {
    const l = inWeek(points, s)
    return l.length ? l.reduce((a, p) => a + p.value, 0) / l.length : null
  }
  const now = avg(start)
  const before = avg(addDays(start, -7))
  return { avg: now, change: now !== null && before !== null ? Math.round((now - before) * 10) / 10 : null }
}

/** Montag der Vorwoche zu `today`. */
export function lastWeek(today: string): string {
  return addDays(weekStart(today), -7)
}

/** Monatsraster: Wochen (Mo–So) mit den Tagen des Monats, Tage außerhalb als null. month 1–12. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const pad = (n: number) => String(n).padStart(2, '0')
  const first = `${year}-${pad(month)}-01`
  const weeks: (string | null)[][] = []
  for (let start = weekStart(first); ; start = addDays(start, 7)) {
    const row = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i)
      return parseDate(d).getMonth() + 1 === month ? d : null
    })
    if (row.every((d) => d === null) && weeks.length) break
    weeks.push(row)
  }
  return weeks
}
