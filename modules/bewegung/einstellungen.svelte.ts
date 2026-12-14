// Einstellungen des Moduls Bewegung, über die Warteschlange (Regel 5). ID = ID der Person.
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { localDate } from '../../web/src/lib/dates'

const C = 'bewegung_settings'

/** Vorschlag für das Wochenziel; die Person setzt es selbst (Plan, Ziel und Streak). */
export const DEFAULT_WEEKLY_GOAL = 3
export const WEEKLY_GOALS = [1, 2, 3, 4, 5, 6, 7]

export interface Settings {
  id: string
  user: string
  weekly_goal: number
  /** Piepton im Timer aus (Standard: an) */
  beep_off: boolean
  /** lokaler Tag der letzten Änderung des Wochenziels (Kennzahl bewegung.wochenziel) */
  goal_date?: string
}

export const einstellungen = $state({ settings: null as Settings | null, loaded: false })

async function refresh() {
  const me = auth.user?.id
  einstellungen.settings = (((await engine.list(C)) as unknown as Settings[]).find((s) => s.user === me) ?? null) as Settings | null
}

export async function loadEinstellungen(): Promise<void> {
  await refresh()
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
  }
  einstellungen.loaded = true
}

export async function saveEinstellungen(patch: Partial<Omit<Settings, 'id' | 'user'>>): Promise<void> {
  const me = auth.user!.id
  if (patch.weekly_goal !== undefined) patch = { ...patch, goal_date: localDate() }
  if (einstellungen.settings) await engine.update(C, einstellungen.settings.id, patch)
  else await engine.create(C, { id: me, user: me, weekly_goal: DEFAULT_WEEKLY_GOAL, beep_off: false, goal_date: localDate(), ...patch })
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}
