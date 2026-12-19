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
  /** Strecke in Metern, optional (z. B. vom Display des Ergometers) */
  distance_m?: number
  /** mittlere Leistung in Watt, optional */
  watts?: number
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

/** Strecke und Leistung für die Anzeige, z. B. „5,2 km · 120 W“, leer ohne Angaben. */
export function extras(e: Pick<Entry, 'distance_m' | 'watts'>): string {
  const km = e.distance_m ? (e.distance_m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' km' : ''
  const w = e.watts ? `${e.watts} W` : ''
  return [km, w].filter(Boolean).join(' · ')
}

/** Kilometer aus dem Formular in ganze Meter; leer = 0. null bei ungültiger Eingabe (0 bis 1000 km). */
export function kmToMeters(km: number | null | undefined): number | null {
  if (km === null || km === undefined || Number.isNaN(km)) return 0
  if (km < 0 || km > 1000) return null
  return Math.round(km * 1000)
}
