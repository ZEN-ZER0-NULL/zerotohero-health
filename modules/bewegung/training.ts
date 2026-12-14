// Trainings: reine Rechnungen (Tests: tests/training.test.ts).
// Formel und Quellen: docs/berechnungen.md, Abschnitt „Bewegung: Verbrauch“.
import { weekStart, addDays } from '../../web/src/lib/dates'
import type { Intensity, Measure } from './katalog'

export interface Entry {
  id: string
  user: string
  date: string
  exercise?: string
  name: string
  measure: Measure
  intensity: Intensity
  code: string
  met: number
  minutes: number
  sets?: number
  reps?: number
  seconds?: number
  kcal?: number
}

/**
 * Geschätzter Verbrauch durch das Training in kcal: (MET − 1) × kg × Stunden.
 * 1 MET wird abgezogen, weil der Ruheumsatz schon im Gesamtumsatz steckt.
 * Ohne Gewicht null (kein Verbrauch, nur ein Hinweis). Gerundet auf ganze kcal.
 */
export function burnedKcal(met: number, kg: number | null | undefined, minutes: number): number | null {
  if (!kg || kg <= 0 || !(minutes > 0)) return null
  return Math.round(Math.max(0, met - 1) * kg * (minutes / 60))
}

export interface DaySum { minutes: number; kcal: number; count: number }

/** Summe eines Tages. */
export function daySum(entries: Entry[], date: string): DaySum {
  const list = entries.filter((e) => e.date === date)
  return {
    minutes: list.reduce((s, e) => s + (e.minutes || 0), 0),
    kcal: Math.round(list.reduce((s, e) => s + (e.kcal || 0), 0)),
    count: list.length,
  }
}

/**
 * Trainings der Woche (Mo–So), in der `date` liegt: Tage mit mindestens einem Eintrag.
 * Mehrere Einträge an einem Tag zählen als ein Training (Entscheidung 35).
 */
export function weekTrainings(entries: Entry[], date: string): number {
  const from = weekStart(date)
  const to = addDays(from, 6)
  return new Set(entries.filter((e) => e.date >= from && e.date <= to).map((e) => e.date)).size
}

/** Kurzbeschreibung des Umfangs, z. B. 3 × 12, 3 × 30 s oder leer bei Dauer. */
export function volume(e: Pick<Entry, 'measure' | 'sets' | 'reps' | 'seconds'>): string {
  if (e.measure === 'reps' && e.sets && e.reps) return `${e.sets} × ${e.reps}`
  if (e.measure === 'hold' && e.sets && e.seconds) return `${e.sets} × ${e.seconds} s`
  return ''
}
