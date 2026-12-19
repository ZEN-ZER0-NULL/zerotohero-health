import { describe, expect, it } from 'vitest'
import { burnedKcal, daySum, extras, kmToMeters, volume, weekTrainings, type Entry } from '../training'

const e = (date: string, minutes: number, kcal?: number): Entry => ({
  id: date + minutes, user: 'u', date, name: 'x', measure: 'duration', intensity: 'moderate', code: '01220', met: 6.8, minutes, kcal,
})

describe('Verbrauch (MET − 1) × kg × Stunden', () => {
  it('rechnet netto ohne Ruheumsatz', () => {
    // Ergometer mittel, 6,8 MET, 70 kg, 30 min: 5,8 × 70 × 0,5 = 203
    expect(burnedKcal(6.8, 70, 30)).toBe(203)
    // Gehen 3,5 MET, 80 kg, 60 min: 2,5 × 80 × 1 = 200
    expect(burnedKcal(3.5, 80, 60)).toBe(200)
  })
  it('ohne Gewicht kein Verbrauch', () => {
    expect(burnedKcal(6.8, null, 30)).toBeNull()
    expect(burnedKcal(6.8, 0, 30)).toBeNull()
    expect(burnedKcal(6.8, undefined, 30)).toBeNull()
  })
  it('ohne Dauer kein Verbrauch, MET unter 1 ergibt 0', () => {
    expect(burnedKcal(6.8, 70, 0)).toBeNull()
    expect(burnedKcal(1, 70, 60)).toBe(0)
  })
})

describe('Tag und Woche', () => {
  const list = [e('2026-12-14', 30, 200), e('2026-12-14', 15, 50.4), e('2026-12-16', 20), e('2026-12-20', 10, 30), e('2026-12-21', 40, 100), e('2026-12-13', 40, 100)]
  it('Tagessumme', () => {
    expect(daySum(list, '2026-12-14')).toEqual({ minutes: 45, kcal: 250, count: 2 })
    expect(daySum(list, '2026-12-15')).toEqual({ minutes: 0, kcal: 0, count: 0 })
  })
  it('Woche Mo–So zählt Tage mit Training, nicht Einträge', () => {
    // 14.12.2026 ist ein Montag; 13. und 21. liegen außerhalb
    expect(weekTrainings(list, '2026-12-17')).toBe(3)
    expect(weekTrainings(list, '2026-12-21')).toBe(1)
  })
})

describe('Umfang', () => {
  it('Sätze × Wiederholungen oder Haltedauer, bei Dauer leer', () => {
    expect(volume({ measure: 'reps', sets: 3, reps: 12 })).toBe('3 × 12')
    expect(volume({ measure: 'hold', sets: 3, seconds: 30 })).toBe('3 × 30 s')
    expect(volume({ measure: 'duration' })).toBe('')
    expect(volume({ measure: 'reps' })).toBe('')
  })
})

describe('Strecke und Watt (optional)', () => {
  it('Anzeige nur mit Angaben', () => {
    expect(extras({ distance_m: 5200, watts: 120 })).toBe('5,2 km · 120 W')
    expect(extras({ distance_m: 12345 })).toBe('12,35 km')
    expect(extras({ watts: 90 })).toBe('90 W')
    expect(extras({})).toBe('')
    expect(extras({ distance_m: 0, watts: 0 })).toBe('')
  })
  it('Kilometer in ganze Meter, leer = 0, außerhalb 0 bis 1000 km ungültig', () => {
    expect(kmToMeters(5.2)).toBe(5200)
    expect(kmToMeters(0.0004)).toBe(0)
    expect(kmToMeters(null)).toBe(0)
    expect(kmToMeters(undefined)).toBe(0)
    expect(kmToMeters(Number.NaN)).toBe(0)
    expect(kmToMeters(-1)).toBeNull()
    expect(kmToMeters(1000.1)).toBeNull()
  })
})
