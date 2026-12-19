// Tage immer in Ortszeit (Regel 12): Kalendertag als YYYY-MM-DD, nie über UTC.

const pad = (n: number) => String(n).padStart(2, '0')

/** Lokaler Kalendertag eines Zeitpunkts. */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** YYYY-MM-DD als lokales Datum (12 Uhr, damit Sommerzeit-Wechsel nichts verschiebt). */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return localDate(d)
}

/** Montag der Woche, in der der Tag liegt (Woche Mo–So, ISO 8601). */
export function weekStart(s: string): string {
  const d = parseDate(s)
  const dow = (d.getDay() + 6) % 7 // Mo = 0
  return addDays(s, -dow)
}

/** Kurzes deutsches Datum, z. B. „Mo, 14.12.“ */
export function shortDate(s: string): string {
  const d = parseDate(s)
  const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]
  return `${wd}, ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

/** Langes deutsches Datum, z. B. „21. Mai 2027“ */
export function longDate(s: string): string {
  const d = parseDate(s)
  return `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}
