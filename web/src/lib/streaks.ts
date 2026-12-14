// Streaks des Kerns (Plan, „Streaks und Motivation“; Entscheidung 37). Reine Rechnung ohne Svelte.
// Alle Tage sind lokale Kalendertage YYYY-MM-DD (Regel 12). Urlaubstage sind neutral.
import { addDays, weekStart } from './dates'
import type { MetricPoint } from './metrics'

export interface StreakResult {
  /** aktuelle Streak (Tage bzw. Wochen) */
  current: number
  /** längste bisher */
  best: number
  /** Die Streak ist gerissen, seit sie zuletzt lief (für den ruhigen Neustart-Satz) */
  broken: boolean
}

/**
 * Tages-Streak: Tage in Folge mit Eintrag. Der laufende Tag bricht nichts, solange er nicht vorbei ist.
 * Urlaubstage zählen weder als Treffer noch als Lücke.
 */
export function dayStreak(days: ReadonlySet<string>, vacation: ReadonlySet<string>, today: string): StreakResult {
  const sorted = [...days].filter((d) => d <= today).sort()
  if (!sorted.length) return { current: 0, best: 0, broken: false }
  let best = 0
  let run = 0
  let hadRun = false
  let broken = false
  for (let d = sorted[0]; d <= today; d = addDays(d, 1)) {
    if (days.has(d)) {
      run++
      hadRun = true
      broken = false
    } else if (vacation.has(d) || d === today) {
      // neutral
    } else {
      if (run > 0) broken = true
      run = 0
    }
    best = Math.max(best, run)
  }
  return { current: run, best, broken: broken && hadRun }
}

export interface Joker {
  /** so viele Trainings unter dem Ziel zählen noch */
  short: number
  /** höchstens ein Joker in so vielen aufeinanderfolgenden Wochen */
  every: number
}

export type WeekState = 'met' | 'joker' | 'neutral' | 'open' | 'missed'

/**
 * Wochen-Streak (Entscheidung 37): Wochen in Folge (Mo–So), in denen die Zahl der Tage mit Eintrag
 * das Wochenziel erreicht. Ziel = letzter Wert der Ziel-Kennzahl bis zum Sonntag der Woche;
 * Wochen vor dem ersten Ziel zählen nicht. Joker: Eine Woche mit `short` Tagen zu wenig zählt,
 * wenn in den `every − 1` Wochen davor kein Joker lag. Eine Woche mit Urlaub, die das Ziel nicht
 * erreicht, ist neutral. Die laufende Woche bricht nichts, solange sie nicht vorbei ist.
 */
export function weekStreak(
  days: ReadonlySet<string>,
  goals: MetricPoint[],
  vacation: ReadonlySet<string>,
  today: string,
  joker?: Joker,
): StreakResult & { weeks: { start: string; state: WeekState; count: number; goal: number }[] } {
  const sortedGoals = [...goals].sort((a, b) => (a.date < b.date ? -1 : 1))
  const empty = { current: 0, best: 0, broken: false, weeks: [] }
  if (!sortedGoals.length || sortedGoals[0].date > today) return empty
  const goalAt = (date: string) => {
    let g = 0
    for (const p of sortedGoals) if (p.date <= date) g = p.value
    return g
  }
  const weeks: { start: string; state: WeekState; count: number; goal: number }[] = []
  const thisWeek = weekStart(today)
  let lastJoker = -Infinity
  let run = 0
  let best = 0
  let broken = false
  let hadRun = false
  for (let start = weekStart(sortedGoals[0].date), i = 0; start <= thisWeek; start = addDays(start, 7), i++) {
    const end = addDays(start, 6)
    const goal = goalAt(end > today ? today : end)
    let count = 0
    let holiday = false
    for (let d = start; d <= end; d = addDays(d, 1)) {
      if (days.has(d)) count++
      if (vacation.has(d)) holiday = true
    }
    let state: WeekState
    if (goal > 0 && count >= goal) state = 'met'
    else if (start === thisWeek) state = 'open'
    else if (holiday) state = 'neutral'
    else if (joker && goal > 0 && count >= goal - joker.short && i - lastJoker >= joker.every) state = 'joker'
    else state = 'missed'
    if (state === 'joker') lastJoker = i
    if (state === 'met' || state === 'joker') {
      run++
      hadRun = true
      broken = false
    } else if (state === 'missed') {
      if (run > 0) broken = true
      run = 0
    }
    best = Math.max(best, run)
    weeks.push({ start, state, count, goal })
  }
  return { current: run, best, broken: broken && hadRun, weeks }
}

/** Alle Tage der Urlaubszeiträume (beide Enden eingeschlossen). */
export function vacationDays(ranges: { from: string; to: string }[]): Set<string> {
  const out = new Set<string>()
  for (const r of ranges) for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.add(d)
  return out
}
