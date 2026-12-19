import { describe, expect, it } from 'vitest'
import { EXERCISES, activity } from '../katalog'
import { LIVE_SCHNELL, VORLAGEN } from '../vorlagen'
import { TB } from '../texte'

describe('Vorlagen und Schnellwahl', () => {
  it('jede Vorlage zeigt auf eine Übung mit Dauer und eine vorhandene Stufe', () => {
    for (const v of VORLAGEN) {
      const e = EXERCISES.find((x) => x.id === v.exercise)
      expect(e, v.exercise).toBeTruthy()
      expect(activity(e!.levels[v.intensity]), v.exercise).toBeTruthy()
      expect(Number.isInteger(v.minutes) && v.minutes >= 1 && v.minutes <= 1440).toBe(true)
    }
    expect(new Set(VORLAGEN.map((v) => v.exercise)).size).toBe(VORLAGEN.length)
  })
  it('Schnellwahl der Stoppuhr nur mit Übungen mit Dauer', () => {
    for (const id of LIVE_SCHNELL) expect(EXERCISES.find((x) => x.id === id)?.measure, id).toBe('duration')
  })
  it('genug Sprüche zum Wechseln, keine doppelt', () => {
    expect(TB.cheers.length).toBeGreaterThanOrEqual(8)
    expect(new Set(TB.cheers).size).toBe(TB.cheers.length)
  })
})
