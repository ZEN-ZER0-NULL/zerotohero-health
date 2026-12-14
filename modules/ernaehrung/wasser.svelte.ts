// Wasser und Fasten in der App, über die Warteschlange des Kerns (Regel 5).
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { addDays, localDate } from '../../web/src/lib/dates'
import type { Fast } from './wasser'

const W = 'ernaehrung_water'
const FA = 'ernaehrung_fasts'
const KEEP_DAYS = 60

export interface Drink {
  id: string
  user: string
  date: string
  ml: number
  changed?: number
}

export const drinks = $state({ list: [] as Drink[], fasts: [] as (Fast & { user: string })[] })

const me = () => auth.user?.id || ''

async function refresh() {
  const u = me()
  drinks.list = ((await engine.list(W)) as unknown as Drink[]).filter((d) => d.user === u)
  drinks.fasts = ((await engine.list(FA)) as unknown as (Fast & { user: string })[]).filter((f) => f.user === u).sort((a, b) => b.start - a.start)
}

export async function loadWasser(): Promise<void> {
  await refresh()
  const u = me()
  if (!u) return
  const from = addDays(localDate(), -KEEP_DAYS)
  await engine.pull(W, `user = "${u}" && date >= "${from}"`, (r) => r.user === u && String(r.date) >= from)
  await engine.pull(FA, `user = "${u}" && date >= "${from}"`, (r) => r.user === u && String(r.date) >= from)
  await refresh()
}

export const drunk = (date: string) => drinks.list.filter((d) => d.date === date).reduce((s, d) => s + d.ml, 0)

export async function drink(ml: number, date = localDate()): Promise<void> {
  await engine.create(W, { user: me(), date, ml: Math.round(ml) })
  await refresh()
}

export async function removeDrink(d: Drink): Promise<void> {
  await engine.remove(W, d.id)
  await refresh()
}

export const runningFast = () => drinks.fasts.find((f) => !f.end) ?? null

export async function startFast(goalHours: number, now = Date.now()): Promise<void> {
  await engine.create(FA, { user: me(), date: localDate(new Date(now)), start: now, end: 0, goal_hours: goalHours })
  await refresh()
}

export async function stopFast(f: Fast, now = Date.now()): Promise<void> {
  await engine.update(FA, f.id, { end: Math.max(now, f.start + 60_000) })
  await refresh()
}

export async function removeFast(f: Fast): Promise<void> {
  await engine.remove(FA, f.id)
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}
