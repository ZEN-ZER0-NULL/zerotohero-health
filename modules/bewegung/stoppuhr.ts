// Live-Stoppuhr für Training mit Zeit (Ergometer, Rudern, Laufen …). Reine Logik ohne Svelte
// (Tests: tests/stoppuhr.test.ts). Kein Ziel, keine Vorgabe: Die Uhr läuft offen, bis man stoppt.
// Die Zeit läuft über Zeitstempel, nicht über gezählte Intervalle: Sperrbildschirm, Tab-Wechsel
// oder Neuladen verlieren keine Zeit. Alle 5 Minuten gibt es einen Anfeuer-Moment (Entscheidung 44).

/** Abstand der Anfeuer-Momente in ms */
export const CHEER_MS = 5 * 60_000

export interface Live {
  /** ID der Übung (Katalog oder eigene) */
  exercise: string
  name: string
  /** Start (ms) */
  started: number
  /** angehalten seit (ms), 0 = läuft */
  pausedAt: number
  /** Summe aller beendeten Pausen (ms) */
  pausedMs: number
}

/** Warm-up vor dem Start: Die Anzeige baut sich auf, man macht sich bereit. */
export const WARMUP_MS = 10_000

/** Neue Stoppuhr; die Zeit zählt erst nach dem Warm-up (started liegt in der Zukunft). */
export function startLive(exercise: { id: string; name: string }, now: number): Live {
  return { exercise: exercise.id, name: exercise.name, started: now + WARMUP_MS, pausedAt: 0, pausedMs: 0 }
}

/** Restzeit des Warm-ups in ms, 0 = die Uhr läuft. */
export function warmupLeft(l: Live, now: number): number {
  return l.pausedAt ? 0 : Math.max(0, l.started - now)
}

/** Warm-up überspringen: sofort los. */
export function skipWarmup(l: Live, now: number): Live {
  return l.started > now ? { ...l, started: now } : l
}

/** Gelaufene Zeit in ms ohne Pausen. */
export function elapsed(l: Live, now: number): number {
  return Math.max(0, (l.pausedAt || now) - l.started - l.pausedMs)
}

export function pauseLive(l: Live, now: number): Live {
  return l.pausedAt ? l : { ...l, pausedAt: now }
}

export function resumeLive(l: Live, now: number): Live {
  return l.pausedAt ? { ...l, pausedMs: l.pausedMs + Math.max(0, now - l.pausedAt), pausedAt: 0 } : l
}

/** Wie viele Anfeuer-Momente bis jetzt erreicht sind (5 min = 1, 10 min = 2 …). */
export function cheers(ms: number): number {
  return Math.floor(ms / CHEER_MS)
}

/** Ringe der Anzeige: Minute, bei der ein Ring voll ist. Innen beginnt es, außen endet es bei 60 min. */
export const RINGS = [5, 10, 15, 25, 40, 60]

/**
 * Füllstand je Ring, 0 bis 1. Ring k füllt sich zwischen der Marke davor und seiner eigenen
 * (0–5, 5–10, 10–15, 15–25, 25–40, 40–60 min). Nach 60 min sind alle voll, die Uhr läuft weiter.
 */
export function ringFill(ms: number): number[] {
  const min = ms / 60_000
  return RINGS.map((to, i) => {
    const from = i ? RINGS[i - 1] : 0
    return Math.min(1, Math.max(0, (min - from) / (to - from)))
  })
}

/** Nächste Ringmarke in Minuten, null nach 60 min. */
export function nextRing(ms: number): number | null {
  return RINGS.find((m) => m * 60_000 > ms) ?? null
}

export type Tier = 'rare' | 'bonus' | 'epic' | 'legendary'

/** Seltenheit des n-ten Moments (n × 5 min), rein optisch: voller Ring episch, 60 min legendär, sonst selten. */
export function tier(n: number): Tier {
  const min = n * 5
  if (min === RINGS[RINGS.length - 1]) return 'legendary'
  if (RINGS.includes(min)) return 'epic'
  return 'rare'
}

/**
 * Überraschung wie am Automaten (variable Belohnung): Ein normaler Moment wird mit Wahrscheinlichkeit
 * BONUS_CHANCE zum Bonus mit mehr Glitzer. `roll` ist eine Zufallszahl von 0 bis < 1. Nur Optik, kein Einsatz.
 */
export const BONUS_CHANCE = 0.25

export function withBonus(t: Tier, roll: number): Tier {
  return t === 'rare' && roll < BONUS_CHANCE ? 'bonus' : t
}

/**
 * Spruch für den n-ten Moment (ab 1). Die Sprüche wechseln der Reihe nach; `seed` (z. B. die
 * Startzeit) verschiebt den Anfang, damit nicht jedes Training gleich beginnt.
 */
export function cheerIndex(n: number, count: number, seed: number): number {
  if (count <= 0) return 0
  return (((Math.floor(seed) + n - 1) % count) + count) % count
}

/** Minuten für den Eintrag: gerundet, mindestens 1, höchstens 1440. */
export function liveMinutes(ms: number): number {
  return Math.min(1440, Math.max(1, Math.round(ms / 60_000)))
}

/** „m:ss“ oder ab einer Stunde „h:mm:ss“. */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
