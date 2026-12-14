// Timer für eigene Abläufe (Plan, „Eigene Abläufe mit Timer“). Reine Logik ohne Svelte.
// Die Zeit läuft über Zeitstempel, nicht über gezählte Intervalle: Sperrbildschirm, Tab-Wechsel
// oder Neuladen verlieren keine Zeit. Der Zustand lässt sich speichern und wiederherstellen.

/**
 * Ein Schritt im Ablauf: Übung mit Wiederholungen (weiter per Knopf) oder mit Dauer, oder Pause.
 * item = Position der Übung im Ablauf (für die Zuordnung der Zeit am Ende).
 */
export type Step =
  | { kind: 'reps'; name: string; reps: number; item?: number; set?: number }
  | { kind: 'time'; name: string; seconds: number; item?: number; set?: number }
  | { kind: 'rest'; seconds: number; item?: number }

export interface TimerState {
  /** Index des Schritts, in dem der Timer zuletzt bestätigt wurde */
  index: number
  /** Beginn dieses Schritts (ms) */
  stepStart: number
  /** Pause seit (ms), 0 = läuft */
  pausedAt: number
  /** Schritte, die übersprungen wurden */
  skipped: number[]
  /** Gebrauchte Zeit (ms, ohne Pausen) je Schritt, der per „Weiter“ verlassen wurde */
  spent: Record<number, number>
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
  return { index: 0, stepStart: now, pausedAt: 0, skipped: [], spent: {} }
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
  const { index, stepStart } = walk(steps, st, now)
  if (index >= steps.length) return st
  const spent = { ...autoSpent(steps, st, index), [index]: Math.max(0, now - stepStart) }
  return { ...st, index: index + 1, stepStart: now, skipped: skip ? [...st.skipped, index] : st.skipped, spent }
}

/** Schritte von st.index bis vor `until`, die von selbst abgelaufen sind: volle Dauer. */
function autoSpent(steps: Step[], st: TimerState, until: number): Record<number, number> {
  const spent = { ...(st.spent || {}) }
  for (let i = st.index; i < until; i++) spent[i] = duration(steps[i]) ?? 0
  return spent
}

/** Gebrauchte Zeit (ms) je Schritt bis `now`, ohne Pausen; der laufende Schritt anteilig. */
export function spentMs(steps: Step[], st: TimerState, now: number): number[] {
  const { index, stepStart } = walk(steps, st, now)
  const spent = autoSpent(steps, st, index)
  if (index < steps.length) spent[index] = Math.max(0, (st.pausedAt || now) - stepStart)
  return steps.map((_, i) => spent[i] ?? 0)
}

/** Ein Eintrag im Ablauf: Übung mit Sätzen, Wiederholungen oder Sekunden je Satz und Pause nach jedem Satz. */
export interface RoutineItem {
  exercise: string
  name: string
  /** Compendium-Code der gewählten Stufe, beim Speichern des Ablaufs festgehalten */
  code: string
  intensity: 'light' | 'moderate' | 'vigorous'
  measure: 'reps' | 'hold' | 'duration'
  sets: number
  /** Wiederholungen je Satz (measure reps) */
  reps?: number
  /** Sekunden je Satz (measure hold oder duration) */
  seconds?: number
  /** Pause nach jedem Satz in Sekunden */
  rest: number
}

/** Ablauf in Schritte zerlegen. Nach dem letzten Satz der letzten Übung keine Pause. */
export function expand(items: RoutineItem[]): Step[] {
  const steps: Step[] = []
  items.forEach((it, item) => {
    for (let set = 1; set <= Math.max(1, it.sets); set++) {
      if (it.measure === 'reps') steps.push({ kind: 'reps', name: it.name, reps: it.reps ?? 0, item, set })
      else steps.push({ kind: 'time', name: it.name, seconds: Math.max(1, it.seconds ?? 0), item, set })
      if (it.rest > 0) steps.push({ kind: 'rest', seconds: it.rest, item })
    }
  })
  if (steps.length && steps[steps.length - 1].kind === 'rest') steps.pop()
  return steps
}

/**
 * Ergebnis je Übung am Ende: gebrauchte Zeit (mit den Pausen danach), gemachte Sätze und ob
 * mindestens ein Satz gemacht und nicht übersprungen wurde.
 */
export function summary(items: RoutineItem[], steps: Step[], st: TimerState, now: number): { ms: number; sets: number; done: boolean }[] {
  const ms = spentMs(steps, st, now)
  const at = position(steps, st, now).index
  const out = items.map(() => ({ ms: 0, sets: 0, done: false }))
  steps.forEach((s, i) => {
    if (s.item === undefined || !out[s.item]) return
    out[s.item].ms += ms[i]
    if (s.kind !== 'rest' && !st.skipped.includes(i) && i < at) {
      out[s.item].sets++
      out[s.item].done = true
    }
  })
  return out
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
