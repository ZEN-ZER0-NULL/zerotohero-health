import { describe, expect, it } from 'vitest'
import { dayStreak, vacationDays, weekStreak } from '../../src/lib/streaks'
import { addDays } from '../../src/lib/dates'

const set = (...d: string[]) => new Set(d)
const none = new Set<string>()

describe('Tages-Streak (Ernährung: Kalorien getrackt)', () => {
  it('zählt Tage in Folge; heute ohne Eintrag bricht nichts', () => {
    const days = set('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13')
    expect(dayStreak(days, none, '2026-12-13')).toEqual({ current: 4, best: 4, broken: false })
    expect(dayStreak(days, none, '2026-12-14')).toEqual({ current: 4, best: 4, broken: false })
    expect(dayStreak(days, none, '2026-12-15')).toEqual({ current: 0, best: 4, broken: true })
  })
  it('Lücke setzt zurück, die längste bleibt', () => {
    const days = set('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06')
    expect(dayStreak(days, none, '2026-12-06')).toEqual({ current: 2, best: 3, broken: false })
  })
  it('Urlaubstage sind neutral', () => {
    const days = set('2026-12-01', '2026-12-02', '2026-12-06')
    const vac = vacationDays([{ from: '2026-12-03', to: '2026-12-05' }])
    expect(dayStreak(days, vac, '2026-12-06').current).toBe(3)
  })
  it('über Sommerzeit und Jahreswechsel', () => {
    const days = set('2026-03-28', '2026-03-29', '2026-03-30', '2026-12-31', '2027-01-01')
    expect(dayStreak(days, none, '2026-03-30').current).toBe(3)
    expect(dayStreak(days, none, '2027-01-01')).toMatchObject({ current: 2, best: 3 })
    const oct = set('2026-10-24', '2026-10-25', '2026-10-26')
    expect(dayStreak(oct, none, '2026-10-26').current).toBe(3)
  })
  it('ohne Einträge keine Streak', () => {
    expect(dayStreak(none, none, '2026-12-14')).toEqual({ current: 0, best: 0, broken: false })
  })
})

describe('Wochen-Streak (Bewegung, Entscheidung 37)', () => {
  // Wochen ab Mo 2026-11-02; Ziel 3 seit 2026-11-02
  const goals = [{ date: '2026-11-02', value: 3 }]
  const joker = { short: 1, every: 4 }
  const week = (start: string, n: number) => {
    return Array.from({ length: n }, (_, i) => addDays(start, i))
  }

  it('Wochen mit erreichtem Ziel in Folge, laufende Woche offen', () => {
    const days = set(...week('2026-11-02', 3), ...week('2026-11-09', 4), ...week('2026-11-16', 1))
    const r = weekStreak(days, goals, none, '2026-11-17', joker)
    expect(r.weeks.map((w) => w.state)).toEqual(['met', 'met', 'open'])
    expect(r).toMatchObject({ current: 2, best: 2, broken: false })
  })

  it('Joker: ein Training zu wenig zählt, höchstens einmal in vier Wochen', () => {
    const days = set(
      ...week('2026-11-02', 2), // Joker
      ...week('2026-11-09', 3),
      ...week('2026-11-16', 2), // zu früh für den nächsten Joker
      ...week('2026-11-23', 3),
    )
    const r = weekStreak(days, goals, none, '2026-11-30', joker)
    expect(r.weeks.map((w) => w.state)).toEqual(['joker', 'met', 'missed', 'met', 'open'])
    expect(r).toMatchObject({ current: 1, best: 2 })
    // vier Wochen nach dem ersten wieder erlaubt
    const later = set(...week('2026-11-02', 2), ...week('2026-11-09', 3), ...week('2026-11-16', 3), ...week('2026-11-23', 3), ...week('2026-11-30', 2))
    expect(weekStreak(later, goals, none, '2026-12-07', joker).weeks.map((w) => w.state)).toEqual(['joker', 'met', 'met', 'met', 'joker', 'open'])
  })

  it('zwei zu wenig ist kein Joker; ohne Joker kein Puffer', () => {
    const days = set(...week('2026-11-02', 3), ...week('2026-11-09', 1))
    expect(weekStreak(days, goals, none, '2026-11-16', joker)).toMatchObject({ current: 0, best: 1, broken: true })
    const short = set(...week('2026-11-02', 3), ...week('2026-11-09', 2))
    expect(weekStreak(short, goals, none, '2026-11-16').weeks[1].state).toBe('missed')
  })

  it('Urlaubswoche ohne erreichtes Ziel ist neutral, mit Ziel zählt sie', () => {
    const days = set(...week('2026-11-02', 3), ...week('2026-11-16', 3))
    const vac = vacationDays([{ from: '2026-11-10', to: '2026-11-12' }])
    const r = weekStreak(days, goals, vac, '2026-11-23', joker)
    expect(r.weeks.map((w) => w.state)).toEqual(['met', 'neutral', 'met', 'open'])
    expect(r.current).toBe(2)
  })

  it('Ziel ändert sich: es gilt der Wert bis zum Sonntag der Woche', () => {
    const days = set(...week('2026-11-02', 2), ...week('2026-11-09', 2))
    const g = [{ date: '2026-10-20', value: 3 }, { date: '2026-11-08', value: 2 }]
    const r = weekStreak(days, g, none, '2026-11-16')
    expect(r.weeks.slice(-3).map((w) => [w.goal, w.state])).toEqual([[2, 'met'], [2, 'met'], [2, 'open']])
  })

  it('ohne Wochenziel keine Streak', () => {
    expect(weekStreak(set('2026-11-02'), [], none, '2026-11-16')).toMatchObject({ current: 0, best: 0, weeks: [] })
  })
})
