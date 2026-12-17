// Wochenleiste unter „Heute“: die sieben Tage der laufenden Woche (Mo–So, Ortszeit) und ob an
// ihnen etwas getrackt wurde. Greift die sieben Segmente des Logos auf.
import { addDays, weekStart } from './dates'

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const

export type WeekDay = { date: string; label: string; done: boolean; today: boolean; future: boolean }

/** Tage der Woche von `today`; `done` enthält die Tage (YYYY-MM-DD) mit mindestens einem Eintrag. */
export function weekStrip(today: string, done: ReadonlySet<string>): WeekDay[] {
  const start = weekStart(today)
  return WEEKDAYS.map((label, i) => {
    const date = addDays(start, i)
    return { date, label, done: done.has(date), today: date === today, future: date > today }
  })
}
