import { describe, expect, it } from 'vitest'
import { clock, expand, next, pause, plannedSeconds, position, resume, spentMs, start, summary, upcoming, type RoutineItem, type Step } from '../timer'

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

describe('Ablauf und Zeit je Übung', () => {
  const items: RoutineItem[] = [
    { exercise: 'kniebeugen', name: 'Kniebeugen', code: '02022', intensity: 'moderate', measure: 'reps', sets: 2, reps: 10, rest: 20 },
    { exercise: 'unterarmstuetz', name: 'Unterarmstütz', code: '02024', intensity: 'light', measure: 'hold', sets: 1, seconds: 30, rest: 15 },
  ]
  const s = expand(items)

  it('zerlegt in Sätze und Pausen, ohne Pause am Ende', () => {
    expect(s.map((x) => x.kind)).toEqual(['reps', 'rest', 'reps', 'rest', 'time'])
    expect(s[4]).toMatchObject({ name: 'Unterarmstütz', seconds: 30, item: 1, set: 1 })
    expect(expand([{ ...items[0], rest: 0 }]).map((x) => x.kind)).toEqual(['reps', 'reps'])
  })

  it('misst die Zeit je Übung ohne Pausenzeit, auch über automatisch abgelaufene Schritte', () => {
    let st = start(T0)
    st = next(s, st, T0 + 40_000) // Satz 1 in 40 s
    st = pause(st, T0 + 50_000)
    st = resume(st, T0 + 350_000) // 5 Minuten Pause zählen nicht
    // Pause (20 s) läuft ab, Satz 2 nach weiteren 30 s
    st = next(s, st, T0 + 350_000 + 10_000 + 30_000)
    const end = T0 + 500_000 // Pause und Unterarmstütz längst abgelaufen
    expect(position(s, st, end).done).toBe(true)
    expect(spentMs(s, st, end)).toEqual([40_000, 20_000, 30_000, 20_000, 30_000])
    expect(summary(items, s, st, end)).toEqual([{ ms: 110_000, sets: 2, done: true }, { ms: 30_000, sets: 1, done: true }])
  })

  it('übersprungene Übung gilt als nicht gemacht', () => {
    let st = start(T0)
    st = next(s, st, T0 + 1_000, true)
    st = next(s, st, T0 + 2_000) // Pause vorzeitig beendet
    st = next(s, st, T0 + 3_000, true)
    st = next(s, st, T0 + 4_000)
    expect(summary(items, s, st, T0 + 5_000)).toEqual([{ ms: 4_000, sets: 0, done: false }, { ms: 1_000, sets: 0, done: false }])
    expect(summary(items, s, st, T0 + 40_000)[1]).toEqual({ ms: 30_000, sets: 1, done: true })
  })
})
