import { describe, it, expect, afterEach } from 'vitest'
import { localDate, weekStart, addDays, shortDate, longDate } from '../../src/lib/dates'
import { parseWeight, weeklyAverages, weeklyChange } from '../../src/lib/weights'

const TZ = process.env.TZ
afterEach(() => {
  process.env.TZ = TZ
})

describe('Tage in Ortszeit (Regel 12)', () => {
  it('kurz nach Mitternacht in Auckland ist dort schon der nächste Tag, in UTC noch nicht', () => {
    process.env.TZ = 'Pacific/Auckland'
    const t = new Date('2026-12-14T11:30:00Z') // 00:30 in Auckland (UTC+13)
    expect(localDate(t)).toBe('2026-12-15')
    expect(t.toISOString().slice(0, 10)).toBe('2026-12-14')
  })
  it('kurz vor Mitternacht in Los Angeles ist dort noch der Vortag', () => {
    process.env.TZ = 'America/Los_Angeles'
    expect(localDate(new Date('2026-12-15T07:30:00Z'))).toBe('2026-12-14')
  })
  it('Sommerzeit-Wechsel verschiebt keine Tage', () => {
    process.env.TZ = 'Europe/Berlin'
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24')
  })
  it('Woche beginnt am Montag', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14') // Montag
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // Sonntag
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
    expect(shortDate('2026-12-14')).toBe('Mo, 14.12.')
  })
})

describe('Gewicht', () => {
  it('liest Eingaben mit Komma, prüft Grenzen', () => {
    expect(parseWeight('92,4')).toBe(92.4)
    expect(parseWeight(' 92.46 ')).toBe(92.5)
    expect(parseWeight('19')).toBeNull()
    expect(parseWeight('501')).toBeNull()
    expect(parseWeight('abc')).toBeNull()
  })
  it('Wochenschnitt ist das Mittel aller Einträge einer Woche Mo–So', () => {
    const w = [
      { id: '1', date: '2026-12-14', weight_kg: 92 },
      { id: '2', date: '2026-12-16', weight_kg: 91 },
      { id: '3', date: '2026-12-20', weight_kg: 90.5 },
      { id: '4', date: '2026-12-21', weight_kg: 90 },
    ]
    expect(weeklyAverages(w)).toEqual([
      { week: '2026-12-14', avg: 91.2, count: 3 },
      { week: '2026-12-21', avg: 90, count: 1 },
    ])
    expect(weeklyChange(w)).toBe(-1.2)
    expect(weeklyChange(w.slice(0, 2))).toBeNull()
  })
})

describe('Langes Datum', () => {
  it('Tag, Monat ausgeschrieben, Jahr', () => {
    expect(longDate('2027-05-21')).toBe('21. Mai 2027')
    expect(longDate('2027-03-01')).toBe('1. März 2027')
  })
})
