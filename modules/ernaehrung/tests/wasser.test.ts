import { describe, expect, it } from 'vitest'
import { clock, duration, fastStatus, waterGoal } from '../wasser'
import { localDate } from '../../../web/src/lib/dates'

describe('Trinkziel nach EFSA', () => {
  it('80 % der Gesamtwasserzufuhr aus Getränken', () => {
    expect(waterGoal('female')).toBe(1600)
    expect(waterGoal('male')).toBe(2000)
  })
  it('Schwangerschaft und Stillzeit', () => {
    expect(waterGoal('female', { pregnant: true })).toBe(1850) // 2.300 × 0,8 = 1.840
    expect(waterGoal('female', { breastfeeding: true })).toBe(2150) // 2.700 × 0,8 = 2.160
  })
})

describe('Fasten', () => {
  // Beginn 20 Uhr Ortszeit, Ziel 16 Stunden: über Mitternacht bis 12 Uhr am nächsten Tag
  const start = new Date(2026, 11, 14, 20, 0).getTime()
  const f = { start, end: 0, goal_hours: 16 }

  it('zählt über Mitternacht weiter', () => {
    const now = new Date(2026, 11, 15, 7, 30).getTime()
    const s = fastStatus(f, now)
    expect(s.running).toBe(true)
    expect(duration(s.elapsedMs)).toBe('11:30 h')
    expect(s.progress).toBeCloseTo(11.5 / 16)
    expect(s.reached).toBe(false)
    expect(localDate(new Date(s.goalAt))).toBe('2026-12-15')
    expect(clock(s.goalAt, start)).toBe('Di 12:00')
    expect(clock(s.goalAt, now)).toBe('12:00')
  })

  it('beendet und erreicht', () => {
    const s = fastStatus({ ...f, end: start + 17 * 3_600_000 }, start + 99 * 3_600_000)
    expect(s.running).toBe(false)
    expect(s.reached).toBe(true)
    expect(s.progress).toBe(1)
    expect(duration(s.elapsedMs)).toBe('17:00 h')
  })
})
