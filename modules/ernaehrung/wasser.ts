// Wasser und Fasten: reine Rechenfunktionen (Tests: tests/wasser.test.ts). Quellen: docs/berechnungen.md

import type { Sex } from './plan'

/** Angemessene Gesamtwasserzufuhr nach EFSA (2010), ml pro Tag. */
export const EFSA_TOTAL_ML: Record<Sex, number> = { female: 2000, male: 2500 }
/** Zuschläge der EFSA: Schwangerschaft +300 ml, Stillzeit +700 ml. */
export const EFSA_PREGNANT_ML = 300
export const EFSA_BREASTFEEDING_ML = 700
/** Anteil aus Getränken; rund 20 % kommen laut EFSA aus Lebensmitteln. */
export const DRINK_SHARE = 0.8

/** Trinkziel pro Tag in ml, auf 50 ml gerundet. */
export function waterGoal(sex: Sex, safety: Record<string, boolean> = {}): number {
  let total = EFSA_TOTAL_ML[sex]
  if (safety.pregnant) total += EFSA_PREGNANT_ML
  if (safety.breastfeeding) total += EFSA_BREASTFEEDING_ML
  return Math.round((total * DRINK_SHARE) / 50) * 50
}

/** Schnellauswahl beim Trinken (ml). */
export const GLASSES = [150, 250, 330, 500] as const

// ---------------------------------------------------------------------------
// Fasten
// ---------------------------------------------------------------------------
export const FAST_PLANS = [12, 14, 16, 18] as const
export const DEFAULT_FAST_HOURS = 16

export interface Fast {
  id: string
  date: string
  /** Beginn, ms seit 1970 */
  start: number
  /** Ende, 0 = läuft noch */
  end: number
  goal_hours: number
}

export interface FastStatus {
  running: boolean
  elapsedMs: number
  goalMs: number
  /** 0 bis 1 */
  progress: number
  reached: boolean
  /** Zeitpunkt, an dem das Ziel erreicht ist (ms) */
  goalAt: number
}

/**
 * Stand eines Fastens. Gerechnet wird mit Zeitpunkten, nicht mit Kalendertagen:
 * Ein Fasten über Mitternacht zählt durchgehend weiter.
 */
export function fastStatus(f: Pick<Fast, 'start' | 'end' | 'goal_hours'>, now: number): FastStatus {
  const until = f.end || now
  const elapsedMs = Math.max(0, until - f.start)
  const goalMs = (f.goal_hours || DEFAULT_FAST_HOURS) * 3_600_000
  return {
    running: !f.end,
    elapsedMs,
    goalMs,
    progress: Math.min(1, elapsedMs / goalMs),
    reached: elapsedMs >= goalMs,
    goalAt: f.start + goalMs,
  }
}

/** Dauer als „15:07 h“. */
export function duration(ms: number): string {
  const min = Math.floor(ms / 60_000)
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`
}

/** Uhrzeit in Ortszeit, mit Wochentag, wenn es nicht der Tag von `ref` ist. */
export function clock(ms: number, ref: number): string {
  const d = new Date(ms)
  const r = new Date(ref)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const sameDay = d.getFullYear() === r.getFullYear() && d.getMonth() === r.getMonth() && d.getDate() === r.getDate()
  return sameDay ? time : `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]} ${time}`
}
