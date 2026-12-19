import { describe, expect, it } from 'vitest'
import { BONUS_CHANCE, WARMUP_MS, skipWarmup, warmupLeft, withBonus, CHEER_MS, RINGS, cheerIndex, cheers, clock, elapsed, liveMinutes, nextRing, pauseLive, resumeLive, ringFill, startLive, tier } from '../stoppuhr'

const MIN = 60_000
const ex = { id: 'rudergeraet', name: 'Rudergerät' }
/** ohne Warm-up, Start bei t */
const at = (t: number) => skipWarmup(startLive(ex, t), t)

describe('Live-Stoppuhr: Zeit über Zeitstempel', () => {
  it('10 s Warm-up, dann läuft sie offen', () => {
    const l = startLive(ex, 1000)
    expect(WARMUP_MS).toBe(10_000)
    expect(l).toEqual({ exercise: 'rudergeraet', name: 'Rudergerät', started: 11_000, pausedAt: 0, pausedMs: 0 })
    expect(warmupLeft(l, 1000)).toBe(10_000)
    expect(warmupLeft(l, 8000)).toBe(3000)
    expect(elapsed(l, 8000)).toBe(0)
    expect(warmupLeft(l, 11_000)).toBe(0)
    expect(elapsed(l, 11_000 + 90 * MIN)).toBe(90 * MIN)
  })
  it('Warm-up überspringen startet sofort', () => {
    const l = skipWarmup(startLive(ex, 1000), 4000)
    expect(l.started).toBe(4000)
    expect(warmupLeft(l, 4000)).toBe(0)
    expect(skipWarmup(l, 9000)).toBe(l)
  })
  it('Pausen zählen nicht, auch mehrere', () => {
    let l = at(0)
    l = pauseLive(l, 5 * MIN)
    expect(elapsed(l, 50 * MIN)).toBe(5 * MIN)
    expect(pauseLive(l, 9 * MIN)).toBe(l)
    l = resumeLive(l, 8 * MIN)
    expect(elapsed(l, 10 * MIN)).toBe(7 * MIN)
    l = resumeLive(pauseLive(l, 12 * MIN), 13 * MIN)
    expect(elapsed(l, 20 * MIN)).toBe(16 * MIN)
    expect(resumeLive(l, 30 * MIN)).toBe(l)
  })
  it('nie negativ', () => {
    expect(elapsed(at(1000), 0)).toBe(0)
  })
})

describe('Anfeuern alle 5 Minuten', () => {
  it('zählt erreichte Momente', () => {
    expect(CHEER_MS).toBe(5 * MIN)
    expect(cheers(4 * MIN + 59_999)).toBe(0)
    expect(cheers(5 * MIN)).toBe(1)
    expect(cheers(61 * MIN)).toBe(12)
  })
  it('Sprüche wechseln der Reihe nach, der Start verschiebt den Anfang', () => {
    expect([1, 2, 3, 4].map((n) => cheerIndex(n, 3, 0))).toEqual([0, 1, 2, 0])
    expect([1, 2, 3].map((n) => cheerIndex(n, 3, 7))).toEqual([1, 2, 0])
    expect(cheerIndex(1, 0, 5)).toBe(0)
  })
  it('Seltenheit: voller Ring episch, 60 min legendär, sonst selten', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 12, 13].map(tier)).toEqual(['epic', 'epic', 'epic', 'rare', 'epic', 'rare', 'rare', 'epic', 'legendary', 'rare'])
  })
})

describe('Ringe bis zur Stunde', () => {
  it('Marken 5, 10, 15, 25, 40, 60 min', () => {
    expect(RINGS).toEqual([5, 10, 15, 25, 40, 60])
  })
  it('füllt einen Ring nach dem anderen', () => {
    expect(ringFill(0)).toEqual([0, 0, 0, 0, 0, 0])
    expect(ringFill(2.5 * MIN)).toEqual([0.5, 0, 0, 0, 0, 0])
    expect(ringFill(20 * MIN)).toEqual([1, 1, 1, 0.5, 0, 0])
    expect(ringFill(50 * MIN)).toEqual([1, 1, 1, 1, 1, 0.5])
    expect(ringFill(90 * MIN)).toEqual([1, 1, 1, 1, 1, 1])
  })
  it('nächste Marke, nach 60 min keine', () => {
    expect(nextRing(0)).toBe(5)
    expect(nextRing(5 * MIN)).toBe(10)
    expect(nextRing(39 * MIN)).toBe(40)
    expect(nextRing(60 * MIN)).toBeNull()
  })
})

describe('Anzeige und Eintrag', () => {
  it('Uhr m:ss, ab einer Stunde h:mm:ss', () => {
    expect(clock(0)).toBe('0:00')
    expect(clock(65_999)).toBe('1:05')
    expect(clock(3_725_000)).toBe('1:02:05')
  })
  it('Minuten gerundet, mindestens 1, höchstens 1440', () => {
    expect(liveMinutes(10_000)).toBe(1)
    expect(liveMinutes(20 * MIN + 29_000)).toBe(20)
    expect(liveMinutes(20 * MIN + 31_000)).toBe(21)
    expect(liveMinutes(2000 * MIN)).toBe(1440)
  })
})

describe('Bonus als Überraschung', () => {
  it('nur normale Momente, mit fester Wahrscheinlichkeit', () => {
    expect(BONUS_CHANCE).toBe(0.25)
    expect(withBonus('rare', 0.1)).toBe('bonus')
    expect(withBonus('rare', 0.25)).toBe('rare')
    expect(withBonus('epic', 0)).toBe('epic')
    expect(withBonus('legendary', 0)).toBe('legendary')
  })
})
