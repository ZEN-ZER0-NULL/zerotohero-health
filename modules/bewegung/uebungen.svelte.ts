// Eigene Übungen über die Warteschlange (Regel 5); der Katalog kommt aus katalog.ts.
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { EXERCISES, type Exercise, type Levels, type Measure } from './katalog'

const C = 'bewegung_exercises'

interface Row {
  id: string
  user: string
  name: string
  measure: Measure
  levels: Levels
}

export const uebungen = $state({ own: [] as Exercise[], loaded: false })

const toExercise = (r: Row): Exercise => ({ id: r.id, name: r.name, measure: r.measure, levels: r.levels || {}, own: true })

async function refresh() {
  const me = auth.user?.id
  uebungen.own = ((await engine.list(C)) as unknown as Row[]).filter((r) => r.user === me).map(toExercise)
}

export async function loadUebungen(): Promise<void> {
  await refresh()
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
  }
  uebungen.loaded = true
}

/** Katalog und eigene Übungen zusammen. */
export function allExercises(): Exercise[] {
  return [...uebungen.own, ...EXERCISES]
}

export async function saveUebung(data: { name: string; measure: Measure; levels: Levels }, existing?: Exercise): Promise<void> {
  if (existing?.own) await engine.update(C, existing.id, { ...data })
  else await engine.create(C, { user: auth.user!.id, ...data })
  await refresh()
}

export async function removeUebung(e: Exercise): Promise<void> {
  if (e.own) await engine.remove(C, e.id)
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}
