import { describe, expect, it } from 'vitest'
import { clock, next, pause, plannedSeconds, position, resume, start, upcoming, type Step } from '../timer'

const steps: Step[] = [
  { kind: 'time', name: 'Hampelmann', seconds: 30 },
  { kind: 'rest', seconds: 15 },
  { kind: 'reps', name: 'Kniebeugen', reps: 12 },
  { kind: 'rest', seconds: 15 },
  { kind: 'time', name: 'Unterarmstütz', seconds: 45 },
]
const T0 = 1_000_000

describe('Timer über Zeitstempel (künstliche Uhr)', () => {
  it('Schritte mit Dauer laufen von selbst weiter, Wiederholungen warten', () => {
    const st = start(T0)
    expect(position(steps, st, T0)).toEqual({ index: 0, remainingMs: 30_000, done: false, paused: false })
    expect(position(steps, st, T0 + 10_000).remainingMs).toBe(20_000)
    expect(position(steps, st, T0 + 31_000)).toMatchObject({ index: 1, remainingMs: 14_000 })
    // Pause vorbei: Kniebeugen warten, auch nach langer Zeit
    expect(position(steps, st, T0 + 45_000)).toMatchObject({ index: 2, remainingMs: null })
    expect(position(steps, st, T0 + 600_000)).toMatchObject({ index: 2, remainingMs: null })
  })

  it('verliert keine Zeit, wenn zwischendurch niemand nachsieht (Sperrbildschirm, Neuladen)', () => {
    const st = start(T0)
    // gespeicherter Zustand, viel später wieder geöffnet: steht korrekt in der Pause nach der ersten Übung
    const restored = JSON.parse(JSON.stringify(st))
    expect(position(steps, restored, T0 + 40_000)).toMatchObject({ index: 1, remainingMs: 5_000 })
  })

  it('Weiter nach Wiederholungen startet die nächste Pause jetzt', () => {
    let st = start(T0)
    const t = T0 + 100_000
    st = next(steps, st, t)
    expect(position(steps, st, t)).toMatchObject({ index: 3, remainingMs: 15_000 })
    expect(position(steps, st, t + 15_000)).toMatchObject({ index: 4, remainingMs: 45_000 })
    expect(position(steps, st, t + 60_000).done).toBe(true)
  })

  it('Pause hält die Zeit an, Weiter setzt sie fort', () => {
    let st = start(T0)
    st = pause(st, T0 + 10_000)
    expect(position(steps, st, T0 + 500_000)).toMatchObject({ index: 0, remainingMs: 20_000, paused: true })
    st = resume(st, T0 + 500_000)
    expect(position(steps, st, T0 + 510_000)).toMatchObject({ index: 0, remainingMs: 10_000, paused: false })
  })

  it('Überspringen merkt sich die Übung', () => {
    let st = start(T0)
    st = next(steps, st, T0 + 5_000, true)
    expect(st.skipped).toEqual([0])
    expect(position(steps, st, T0 + 5_000)).toMatchObject({ index: 1, remainingMs: 15_000 })
  })

  it('Vorschau, geplante Dauer und Anzeige', () => {
    expect(upcoming(steps, 0)).toEqual(steps[2])
    expect(upcoming(steps, 4)).toBeNull()
    expect(plannedSeconds(steps)).toBe(105)
    expect(clock(65_000)).toBe('1:05')
    expect(clock(400)).toBe('0:01')
  })
})
