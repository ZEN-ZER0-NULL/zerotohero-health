// Eigene Abläufe über die Warteschlange (Regel 5). Ein laufender Timer liegt in der Ablage pro Person,
// damit Neuladen oder Sperrbildschirm keine Zeit verlieren (Zeit über Zeitstempel, timer.ts).
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { readUserItem, writeUserItem } from '../../web/src/lib/userstorage'
import type { RoutineItem, TimerState } from './timer'

const C = 'bewegung_routines'
const RUN = 'bewegung.lauf'

export interface Routine {
  id: string
  user: string
  name: string
  items: RoutineItem[]
}

/** Laufender Timer: Kopie des Ablaufs beim Start, Zustand und Startzeit. */
export interface Run {
  routine: { id: string; name: string; items: RoutineItem[] }
  state: TimerState
  started: number
}

export const routinen = $state({ list: [] as Routine[], loaded: false })

async function refresh() {
  const me = auth.user?.id
  routinen.list = ((await engine.list(C)) as unknown as Routine[]).filter((r) => r.user === me).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export async function loadRoutinen(): Promise<void> {
  await refresh()
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
  }
  routinen.loaded = true
}

export async function saveRoutine(data: { name: string; items: RoutineItem[] }, existing?: Routine): Promise<void> {
  if (existing) await engine.update(C, existing.id, { ...data })
  else await engine.create(C, { user: auth.user!.id, ...data })
  await refresh()
}

export async function copyRoutine(r: Routine, name: string): Promise<void> {
  await engine.create(C, { user: auth.user!.id, name: name.slice(0, 80), items: r.items.map((i) => ({ ...i })) })
  await refresh()
}

export async function removeRoutine(r: Routine): Promise<void> {
  await engine.remove(C, r.id)
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}

export function readRun(): Run | null {
  return readUserItem<Run | null>(RUN, null)
}

export function writeRun(run: Run | null): void {
  writeUserItem(RUN, run)
}
