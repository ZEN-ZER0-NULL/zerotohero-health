// Timer für eigene Abläufe (Plan, „Eigene Abläufe mit Timer“). Reine Logik ohne Svelte.
// Die Zeit läuft über Zeitstempel, nicht über gezählte Intervalle: Sperrbildschirm, Tab-Wechsel
// oder Neuladen verlieren keine Zeit. Der Zustand lässt sich speichern und wiederherstellen.

/** Ein Schritt im Ablauf: Übung mit Wiederholungen (weiter per Knopf) oder mit Dauer, oder Pause. */
export type Step =
  | { kind: 'reps'; name: string; reps: number }
  | { kind: 'time'; name: string; seconds: number }
  | { kind: 'rest'; seconds: number }

export interface TimerState {
  /** Index des Schritts, in dem der Timer zuletzt bestätigt wurde */
  index: number
  /** Beginn dieses Schritts (ms) */
  stepStart: number
  /** Pause seit (ms), 0 = läuft */
  pausedAt: number
  /** Schritte, die übersprungen wurden */
  skipped: number[]
}

export interface Position {
  index: number
  /** Restzeit in ms bei Schritten mit Dauer, sonst null */
  remainingMs: number | null
  done: boolean
  paused: boolean
}

const duration = (s: Step) => (s.kind === 'reps' ? null : s.seconds * 1000)

export function start(now: number): TimerState {
  return { index: 0, stepStart: now, pausedAt: 0, skipped: [] }
}

/**
 * Wo steht der Timer zum Zeitpunkt `now`? Schritte mit Dauer laufen von selbst weiter,
 * Schritte mit Wiederholungen warten auf „Weiter“. Gibt auch den Beginn des aktuellen Schritts zurück.
 */
function walk(steps: Step[], st: TimerState, now: number): { index: number; stepStart: number } {
  const t = st.pausedAt || now
  let index = st.index
  let stepStart = st.stepStart
  while (index < steps.length) {
    const d = duration(steps[index])
    if (d === null || t - stepStart < d) break
    stepStart += d
    index++
  }
  return { index, stepStart }
}

export function position(steps: Step[], st: TimerState, now: number): Position {
  const { index, stepStart } = walk(steps, st, now)
  if (index >= steps.length) return { index: steps.length, remainingMs: null, done: true, paused: false }
  const d = duration(steps[index])
  const t = st.pausedAt || now
  return { index, remainingMs: d === null ? null : Math.max(0, d - (t - stepStart)), done: false, paused: st.pausedAt > 0 }
}

/** Zum nächsten Schritt (nach Wiederholungen oder vorzeitig). skip = als ausgelassen merken. */
export function next(steps: Step[], st: TimerState, now: number, skip = false): TimerState {
  if (st.pausedAt) st = resume(st, now)
  const { index } = walk(steps, st, now)
  if (index >= steps.length) return st
  return { ...st, index: index + 1, stepStart: now, skipped: skip ? [...st.skipped, index] : st.skipped }
}

export function pause(st: TimerState, now: number): TimerState {
  return st.pausedAt ? st : { ...st, pausedAt: now }
}

export function resume(st: TimerState, now: number): TimerState {
  if (!st.pausedAt) return st
  return { ...st, stepStart: st.stepStart + (now - st.pausedAt), pausedAt: 0 }
}

/** Nächste Übung nach dem Schritt `index` (Pausen übersprungen), für die Vorschau. */
export function upcoming(steps: Step[], index: number): Step | null {
  for (let i = index + 1; i < steps.length; i++) if (steps[i].kind !== 'rest') return steps[i]
  return null
}

/** Geplante Gesamtdauer in Sekunden, nur Schritte mit Dauer (Wiederholungen haben keine feste Zeit). */
export function plannedSeconds(steps: Step[]): number {
  return steps.reduce((s, x) => s + (x.kind === 'reps' ? 0 : x.seconds), 0)
}

/** „m:ss“ für die Anzeige der Restzeit. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
