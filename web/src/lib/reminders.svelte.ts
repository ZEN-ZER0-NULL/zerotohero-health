// Einstellungen der Erinnerungen, über die Warteschlange (Regel 5). Ein Eintrag pro Person, ID = Person.
// Uhrzeiten gelten in der Zeitzone des Geräts; der Server rechnet damit den lokalen Tag (Regel 12).
import { engine } from './sync.svelte'
import { auth } from './auth.svelte'

const C = 'core_reminders'

export type ReminderItem = { on: boolean; time?: string }

export interface ReminderSettings {
  id: string
  user: string
  items: Record<string, ReminderItem>
  tz: string
}

export const reminders = $state({ settings: null as ReminderSettings | null, loaded: false })

/** Zeitzone des Geräts (IANA), sonst UTC */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

async function refresh() {
  const me = auth.user?.id
  reminders.settings = (((await engine.list(C)) as unknown as ReminderSettings[]).find((s) => s.user === me) ?? null) as ReminderSettings | null
}

export async function loadReminders(): Promise<void> {
  await refresh()
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
    // unterwegs in einer anderen Zeitzone: Erinnerungen folgen dem Gerät
    const s = reminders.settings
    if (s && s.tz !== deviceTimeZone()) await engine.update(C, s.id, { tz: deviceTimeZone() })
    await refresh()
  }
  reminders.loaded = true
}

/** Stand einer Erinnerung; ohne Eintrag aus und mit der Standardzeit des Moduls */
export function reminderState(key: string, defaultTime: string): { on: boolean; time: string } {
  const it = reminders.settings?.items?.[key]
  return { on: it?.on === true, time: it?.time || defaultTime }
}

export async function setReminder(key: string, patch: Partial<ReminderItem>): Promise<void> {
  const me = auth.user!.id
  const s = reminders.settings
  const items = { ...(s?.items ?? {}) }
  items[key] = { ...(items[key] ?? { on: false }), ...patch }
  if (s) await engine.update(C, s.id, { items, tz: deviceTimeZone() })
  else await engine.create(C, { id: me, user: me, items, tz: deviceTimeZone() })
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}
