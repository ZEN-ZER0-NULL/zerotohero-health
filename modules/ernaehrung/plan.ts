// Bedarf, Ziel, Tempo, Makros und Plan-Check: reine Rechenfunktionen (aus NutriFree, angepasst).
// Jede Zahl mit Quelle in docs/berechnungen.md (Regel 9). Tests: tests/plan.test.ts
import { addDays, parseDate, weekStart } from '../../web/src/lib/dates'

export type Sex = 'female' | 'male'
export type Goal = 'lose' | 'maintain' | 'gain'

/** Energiegehalt einer Gewichtsänderung, statische Näherung. */
export const KCAL_PER_KG = 7700

/** PAL je Aktivitätsstufe für Beruf und Alltag ohne Sport: Mitte der DGE-Bereiche (Entscheidung 24). */
export const PAL: Record<number, number> = { 1: 1.25, 2: 1.45, 3: 1.65, 4: 1.85, 5: 2.2 }

/** Wochentempo zur Auswahl (kg pro Woche). */
export const LOSE_PACES = [0.25, 0.5, 0.75, 1] as const
export const GAIN_PACES = [0.25, 0.5] as const
export const DEFAULT_PACE = { lose: 0.5, gain: 0.25 } as const
/** Abnehmen höchstens 1 %, Zunehmen höchstens 0,5 % des Körpergewichts pro Woche. */
export const MAX_RATE = { lose: 0.01, gain: 0.005 } as const
/** Muskelaufbau ohne Zielgewicht: kleiner Überschuss. */
export const GAIN_SURPLUS = 250
/** Plan-Check: höchstens so viel Änderung auf einmal, darunter keine Änderung. */
export const MAX_CHANGE = 200
export const MIN_CHANGE = 50
export const CHECK_DAYS = 14

/** Untergrenze der Tageskalorien ohne ärztliche Begleitung. */
export function kcalFloor(sex: Sex): number {
  return sex === 'male' ? 1500 : 1200
}

export function age(birthYear: number, today: string): number {
  return birthYear > 0 ? parseDate(today).getFullYear() - birthYear : 0
}

/** Grundumsatz nach Mifflin-St Jeor (1990). */
export function bmr(sex: Sex, kg: number, cm: number, years: number): number {
  return 10 * kg + 6.25 * cm - 5 * years + (sex === 'male' ? 5 : -161)
}

/** Gesamtumsatz ohne Sport. Unbekannte Stufe: Stufe 2. */
export function tdee(bmrKcal: number, activity: number): number {
  return bmrKcal * (PAL[activity] ?? PAL[2])
}

export function bmi(kg: number, cm: number): number {
  return cm > 0 ? kg / (cm / 100) ** 2 : 0
}

/** Gewicht bei BMI 25: Bezugsgewicht für Eiweiß. */
export function referenceWeight(kg: number, cm: number): number {
  return cm > 0 ? Math.min(kg, 25 * (cm / 100) ** 2) : kg
}

// ---------------------------------------------------------------------------
// Sicherheit (Antworten auf die Fragen des Moduls, Regel 8)
// ---------------------------------------------------------------------------
export type SafetyReason = 'pregnant' | 'breastfeeding' | 'eating_disorder' | 'underweight'
export interface SafetyResult {
  /** kein Kaloriendefizit planen */
  noDeficit: boolean
  reasons: SafetyReason[]
  /** Hinweis ohne Folgen für den Plan */
  diabetesNote: boolean
}

export function safetyCheck(answers: Record<string, boolean>, bmiValue: number): SafetyResult {
  const reasons: SafetyReason[] = []
  for (const k of ['pregnant', 'breastfeeding', 'eating_disorder'] as const) if (answers[k]) reasons.push(k)
  if (bmiValue > 0 && bmiValue < 18.5) reasons.push('underweight')
  return { noDeficit: reasons.length > 0, reasons, diabetesNote: !!answers.diabetes }
}

// ---------------------------------------------------------------------------
// Plan: Tageskalorien aus Ziel und Tempo
// ---------------------------------------------------------------------------
export interface PlanInput {
  sex: Sex
  kg: number
  cm: number
  years: number
  activity: number
  goal: Goal
  /** Wunschgewicht in kg, 0 = keins */
  targetKg: number
  /** Tempo in kg pro Woche; 0 = Standard */
  pace: number
  /** aus safetyCheck: kein Defizit */
  noDeficit?: boolean
  today: string
}

export type PlanWarning =
  | { code: 'too_fast'; maxPace: number }
  | { code: 'floor'; floor: number; pace: number }
  | { code: 'below_bmr'; bmr: number }
  | { code: 'target_wrong_side' }
  | { code: 'no_deficit' }

export interface Plan {
  bmr: number
  tdee: number
  /** Tageskalorien, auf 10 gerundet */
  kcal: number
  /** Tempo in kg pro Woche (positiv = ab, negativ = zu) */
  pace: number
  floor: number
  /** Zieldatum beim Tempo, leer ohne Ziel */
  date: string
  weeks: number
  warnings: PlanWarning[]
}

const round10 = (v: number) => Math.round(v / 10) * 10

export function makePlan(p: PlanInput): Plan {
  const base = bmr(p.sex, p.kg, p.cm, p.years)
  const total = tdee(base, p.activity)
  const floor = kcalFloor(p.sex)
  const warnings: PlanWarning[] = []
  const out: Plan = { bmr: Math.round(base), tdee: Math.round(total), kcal: round10(total), pace: 0, floor, date: '', weeks: 0, warnings }

  if (p.goal === 'lose' && p.noDeficit) {
    warnings.push({ code: 'no_deficit' })
    return out
  }
  if (p.goal === 'maintain') return out
  const target = p.targetKg || 0
  const diff = p.goal === 'lose' ? p.kg - target : target - p.kg
  if (target > 0 && diff <= 0) {
    warnings.push({ code: 'target_wrong_side' })
    return out
  }
  if (p.goal === 'gain' && !(target > 0)) {
    out.kcal = round10(total + GAIN_SURPLUS)
    return out
  }

  const maxPace = p.kg * MAX_RATE[p.goal]
  let pace = p.pace > 0 ? p.pace : DEFAULT_PACE[p.goal]
  if (pace > maxPace) {
    pace = maxPace
    warnings.push({ code: 'too_fast', maxPace: Math.round(maxPace * 100) / 100 })
  }
  const daily = (pace * KCAL_PER_KG) / 7
  let kcal = p.goal === 'lose' ? total - daily : total + daily
  if (p.goal === 'lose' && kcal < floor) {
    kcal = floor
    pace = Math.max(0, ((total - floor) * 7) / KCAL_PER_KG)
    warnings.push({ code: 'floor', floor, pace: Math.round(pace * 100) / 100 })
  }
  if (p.goal === 'lose' && kcal < base && kcal >= floor) warnings.push({ code: 'below_bmr', bmr: Math.round(base) })
  out.kcal = round10(kcal)
  out.pace = p.goal === 'lose' ? pace : -pace
  if (pace > 0 && target > 0) {
    out.weeks = diff / pace
    out.date = addDays(p.today, Math.round(out.weeks * 7))
  }
  return out
}

// ---------------------------------------------------------------------------
// Tägliches Defizit statt Tempo (Alpha-Test, Entscheidung 47)
// ---------------------------------------------------------------------------
/** Defizit in kcal am Tag bei einem Tempo in kg pro Woche (7.700 kcal je kg). */
export function deficitFromPace(pace: number): number {
  return Math.round((pace * KCAL_PER_KG) / 7)
}

/** Tempo in kg pro Woche bei einem täglichen Defizit, auf 4 Stellen gerundet. */
export function paceFromDeficit(kcal: number): number {
  return Math.round(((kcal * 7) / KCAL_PER_KG) * 10000) / 10000
}

/** Eingabegrenzen des Defizits: darunter kaum messbar, darüber mehr als 1 kg pro Woche (Grenze des Servers). */
export const DEFICIT_MIN = 100
export const DEFICIT_MAX = deficitFromPace(LOSE_PACES[LOSE_PACES.length - 1])

/** Eingabe prüfen: ganze kcal zwischen DEFICIT_MIN und DEFICIT_MAX, sonst null. */
export function parseDeficit(text: string): number | null {
  const t = text.trim().replace(/\s|\./g, '')
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return n >= DEFICIT_MIN && n <= DEFICIT_MAX ? n : null
}

// ---------------------------------------------------------------------------
// Fortschritt zum Wunschgewicht (Dashboard, Entscheidung 47)
// ---------------------------------------------------------------------------
export interface Progress {
  /** erreichter Anteil des Weges vom Startgewicht zum Wunschgewicht, 0–100, ganze Prozent */
  percent: number
  /** noch fehlende kg (0, wenn erreicht) */
  remainingKg: number
  reached: boolean
}

/**
 * Anteil des Weges: (Start − Aktuell) / (Start − Ziel) beim Abnehmen, umgekehrt beim Zunehmen.
 * Begrenzt auf 0–100 %. Null ohne Wunschgewicht, beim Halten oder wenn Start schon auf der Zielseite lag.
 */
export function goalProgress(o: { goal: Goal; startKg: number; currentKg: number; targetKg: number }): Progress | null {
  if (o.goal === 'maintain' || !(o.targetKg > 0) || !(o.startKg > 0) || !(o.currentKg > 0)) return null
  const sign = o.goal === 'lose' ? 1 : -1
  const total = sign * (o.startKg - o.targetKg)
  if (total <= 0) return null
  const done = sign * (o.startKg - o.currentKg)
  const remaining = Math.max(0, sign * (o.currentKg - o.targetKg))
  const percent = Math.max(0, Math.min(100, Math.floor((done / total) * 100)))
  return { percent: remaining === 0 ? 100 : Math.min(percent, 99), remainingKg: Math.round(remaining * 10) / 10, reached: remaining === 0 }
}

/**
 * Ausgangsgewicht, das gespeichert werden soll, oder null, wenn nichts zu tun ist.
 * Erstes Mal: Gewicht zum Planbeginn (sonst das aktuelle). Neues Wunschgewicht: aktuelles Gewicht.
 */
export function goalBaseline(
  stored: { startKg: number; targetKg: number; planStart: string },
  targetKg: number,
  weights: { date: string; value: number }[],
  today: string,
): { goal_start_kg: number; goal_target_kg: number } | null {
  if (!(targetKg > 0)) return null
  if (stored.startKg > 0 && stored.targetKg === targetKg) return null
  const at = (day: string) => [...weights].filter((w) => w.date <= day).sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1) ?? null
  const first = !(stored.targetKg > 0)
  const w = (first && stored.planStart ? at(stored.planStart) : null) ?? at(today)
  return w ? { goal_start_kg: w.value, goal_target_kg: targetKg } : null
}

// ---------------------------------------------------------------------------
// Makros
// ---------------------------------------------------------------------------
export interface Macros {
  protein: number
  fat: number
  carbs: number
  fiber: number
}

/** Eiweiß je kg Bezugsgewicht: 0,8 g (ab 65: 1,0 g) beim Halten, 1,6 g beim Ab- und Zunehmen. */
export function macros(kcal: number, goal: Goal, kg: number, cm: number, years: number): Macros {
  const perKg = goal === 'maintain' ? (years >= 65 ? 1.0 : 0.8) : 1.6
  const protein = Math.min(Math.round(referenceWeight(kg, cm) * perKg), Math.round((kcal * 0.35) / 4))
  const fat = Math.round((kcal * 0.3) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { protein, fat, carbs, fiber: 30 }
}

// ---------------------------------------------------------------------------
// Wochenschnitt: Bewertung des Budgets über die Woche, nicht Tag für Tag
// ---------------------------------------------------------------------------
export interface WeekStatus {
  /** Montag der Woche */
  start: string
  /** Tage mit mindestens einem Eintrag, bis heute */
  trackedDays: number
  /** Schnitt der getrackten Tage in kcal */
  average: number
  /** Schnitt minus Budget (negativ = darunter) */
  difference: number
}

export function weekStatus(daily: { date: string; kcal: number }[], budget: number | ((date: string) => number), today: string): WeekStatus {
  const start = weekStart(today)
  const days = daily.filter((d) => d.date >= start && d.date <= today && d.kcal > 0)
  const sum = days.reduce((s, d) => s + d.kcal, 0)
  const average = days.length ? Math.round(sum / days.length) : 0
  // Budget je Tag (mit Training verschieden): verglichen wird mit dem Schnitt der Budgets der getrackten Tage
  const budgetOf = typeof budget === 'number' ? () => budget : budget
  const avgBudget = days.length ? Math.round(days.reduce((s, d) => s + budgetOf(d.date), 0) / days.length) : 0
  return { start, trackedDays: days.length, average, difference: days.length ? average - avgBudget : 0 }
}

// ---------------------------------------------------------------------------
// Training: Anteil des Verbrauchs aus dem Modul Bewegung (Entscheidung 4)
// ---------------------------------------------------------------------------
/** Wählbare Anteile in Prozent; 0 schaltet die Anrechnung aus. */
export const EXERCISE_SHARES = [0, 25, 50, 75, 100]
export const DEFAULT_EXERCISE_SHARE = 50

/** Gespeicherter Wert ('' = Standard) als Prozent. */
export function exerciseShare(stored: string | undefined | null): number {
  const n = stored === '' || stored == null ? DEFAULT_EXERCISE_SHARE : Number(stored)
  return EXERCISE_SHARES.includes(n) ? n : DEFAULT_EXERCISE_SHARE
}

/** Zusätzliche kcal im Tagesbudget: Anteil des geschätzten Trainingsverbrauchs, auf 10 kcal gerundet. */
export function exerciseBonus(burnedKcal: number, sharePercent: number): number {
  if (!(burnedKcal > 0) || !(sharePercent > 0)) return 0
  return Math.round((burnedKcal * sharePercent) / 100 / 10) * 10
}

// ---------------------------------------------------------------------------
// Plan-Check: Nachjustieren aus dem Gewichtsverlauf
// ---------------------------------------------------------------------------
export interface Point {
  date: string
  kg: number
}

const dayNumber = (s: string) => Math.round(parseDate(s).getTime() / 86_400_000)
export const daysBetween = (a: string, b: string) => dayNumber(b) - dayNumber(a)

/** Steigung der Ausgleichsgeraden in kg pro Tag. */
export function trend(points: Point[]): number | null {
  if (points.length < 2) return null
  const xs = points.map((p) => dayNumber(p.date))
  const ys = points.map((p) => p.kg)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  let num = 0
  let den = 0
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    den += (xs[i] - mx) ** 2
  }
  return den > 0 ? num / den : null
}

export interface Adjustment {
  /** beobachtetes Tempo in kg pro Woche (positiv = ab) */
  observed: number
  planned: number
  /** geschätzter tatsächlicher Gesamtumsatz aus Essen und Gewicht */
  estimatedTdee?: number
  kcal: number
  change: number
  basis: 'intake' | 'deviation'
}

/**
 * Vorschlag für ein neues Kalorienziel. Braucht mindestens 4 Gewichtswerte über mindestens 14 Tage.
 * Mit mindestens 10 getrackten Tagen wird der tatsächliche Umsatz geschätzt, sonst nach der
 * Abweichung vom Plan korrigiert. Änderung höchstens ±200 kcal, unter 50 kcal keine.
 */
export function adjust(o: {
  weights: Point[]
  currentKcal: number
  plannedPace: number
  floor: number
  goal: Goal
  avgIntake?: number
  trackedDays?: number
}): Adjustment | null {
  const w = [...o.weights].sort((a, b) => (a.date < b.date ? -1 : 1))
  if (w.length < 4 || daysBetween(w[0].date, w[w.length - 1].date) < CHECK_DAYS) return null
  const slope = trend(w)
  if (slope === null) return null
  const observed = -slope * 7
  const planned = o.goal === 'maintain' ? 0 : o.plannedPace
  let target: number
  let estimatedTdee: number | undefined
  let basis: Adjustment['basis']
  if (o.avgIntake && (o.trackedDays || 0) >= 10) {
    estimatedTdee = o.avgIntake + (observed * KCAL_PER_KG) / 7
    target = estimatedTdee - (planned * KCAL_PER_KG) / 7
    basis = 'intake'
  } else {
    target = o.currentKcal + ((observed - planned) * KCAL_PER_KG) / 7
    basis = 'deviation'
  }
  let change = Math.max(-MAX_CHANGE, Math.min(MAX_CHANGE, target - o.currentKcal))
  if (Math.abs(change) < MIN_CHANGE) change = 0
  let kcal = round10(o.currentKcal + change)
  if (o.goal === 'lose' && kcal < o.floor) kcal = o.floor
  return {
    observed: Math.round(observed * 100) / 100,
    planned,
    estimatedTdee: estimatedTdee ? Math.round(estimatedTdee) : undefined,
    kcal,
    change: kcal - o.currentKcal,
    basis,
  }
}
