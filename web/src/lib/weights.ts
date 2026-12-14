// Gewichtsverlauf: reine Rechnungen, Formeln mit Quelle in docs/berechnungen.md.
import { weekStart } from './dates'

export type Weight = { id: string; date: string; weight_kg: number }

export const WEIGHT_MIN = 20
export const WEIGHT_MAX = 500

/** Gewicht aus einer Eingabe wie „92,4“ lesen; null, wenn ungültig. Eine Nachkommastelle. */
export function parseWeight(input: string): number | null {
  const v = Number(input.trim().replace(',', '.'))
  if (!Number.isFinite(v) || v < WEIGHT_MIN || v > WEIGHT_MAX) return null
  return Math.round(v * 10) / 10
}

/** Wochenschnitt: arithmetisches Mittel aller Einträge einer Kalenderwoche (Mo–So). */
export function weeklyAverages(weights: Weight[]): { week: string; avg: number; count: number }[] {
  const byWeek = new Map<string, number[]>()
  for (const w of weights) {
    const k = weekStart(w.date)
    byWeek.set(k, [...(byWeek.get(k) ?? []), w.weight_kg])
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([week, vals]) => ({ week, avg: Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10, count: vals.length }))
}

export function sortByDate(weights: Weight[]): Weight[] {
  return [...weights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** Veränderung des Wochenschnitts gegenüber der Vorwoche (kg), wenn beide vorhanden. */
export function weeklyChange(weights: Weight[]): number | null {
  const avgs = weeklyAverages(weights)
  if (avgs.length < 2) return null
  const [prev, last] = avgs.slice(-2)
  return Math.round((last.avg - prev.avg) * 10) / 10
}
