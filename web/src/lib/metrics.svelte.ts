// Kennzahlen lesen (Entscheidung 3 und 12): Module lesen core_metrics nur über diese Funktion
// und nur Kennzahlen, die sie in ihrer Beschreibung unter `reads` angeben oder selbst liefern.
// Die Werte liegen auch auf dem Gerät, damit sie ohne Netz verfügbar sind.
import { engine } from './sync.svelte'
import { auth } from './auth.svelte'
import { active, installed } from './modules.svelte'
import { mayReadMetric } from './registry'

const C = 'core_metrics'

import type { MetricPoint } from './metrics'
export type { MetricPoint } from './metrics'
export { latest } from './metrics'

async function local(user: string, key: string): Promise<MetricPoint[]> {
  return ((await engine.list(C)) as unknown as { user: string; key: string; date: string; value: number }[])
    .filter((m) => m.user === user && m.key === key)
    .map((m) => ({ date: m.date, value: m.value }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}

/** Verlauf einer Kennzahl, nach Datum aufsteigend. Erst der Stand auf dem Gerät, dann (online) vom Server. */
export async function readMetric(module: string, key: string, opts: { refresh?: boolean } = { refresh: true }): Promise<MetricPoint[]> {
  if (!mayReadMetric(installed, module, key)) throw new Error(`Modul „${module}“ hat die Kennzahl „${key}“ nicht angemeldet.`)
  const user = auth.user?.id
  if (!user) return []
  if (opts.refresh) {
    const k = key.replace(/[^a-z0-9_.]/g, '')
    await engine.pull(C, `user = "${user}" && key = "${k}"`, (r) => r.user === user && r.key === k)
  }
  return local(user, key)
}

/**
 * Nutzt die Person das Modul, das diese Kennzahl liefert? Kennzahlen des Kerns immer.
 * So kann ein Modul eine fremde Kennzahl ignorieren, wenn die Person das liefernde Modul abgewählt hat.
 */
export function metricSourceActive(key: string): boolean {
  const source = key.split('.')[0]
  return source === 'core' || active().mods.some((m) => m.id === source)
}

/**
 * Kennzahl für den Kern (Streaks, Kalender, Wochenbericht). Der Kern darf alle Kennzahlen lesen;
 * Module nutzen readMetric mit ihrer Beschreibung.
 */
export async function readCoreMetric(key: string, opts: { refresh?: boolean } = { refresh: true }): Promise<MetricPoint[]> {
  const user = auth.user?.id
  if (!user) return []
  if (opts.refresh) {
    const k = key.replace(/[^a-z0-9_.]/g, '')
    await engine.pull(C, `user = "${user}" && key = "${k}"`, (r) => r.user === user && r.key === k)
  }
  return local(user, key)
}

/**
 * Mehrere Kennzahlen für den Kern in einer Anfrage vom Server holen und auf dem Gerät ablegen.
 * Eine Anfrage statt einer je Schlüssel: Kalender und Wochenbericht brauchen alle zugleich.
 */
export async function pullCoreMetrics(keys: string[]): Promise<void> {
  const user = auth.user?.id
  const ks = [...new Set(keys.map((k) => k.replace(/[^a-z0-9_.]/g, '')))].filter(Boolean)
  if (!user || !ks.length) return
  const set = new Set(ks)
  await engine.pull(C, `user = "${user}" && (${ks.map((k) => `key = "${k}"`).join(' || ')})`, (r) => r.user === user && set.has(r.key as string))
}

/** Stand auf dem Gerät für mehrere Kennzahlen, je Schlüssel nach Datum aufsteigend. */
export async function readLocalCoreMetrics(keys: string[]): Promise<Record<string, MetricPoint[]>> {
  const user = auth.user?.id
  const out: Record<string, MetricPoint[]> = Object.fromEntries(keys.map((k) => [k, [] as MetricPoint[]]))
  if (!user) return out
  for (const m of (await engine.list(C)) as unknown as { user: string; key: string; date: string; value: number }[]) {
    if (m.user === user && out[m.key]) out[m.key].push({ date: m.date, value: m.value })
  }
  for (const k of keys) out[k].sort((a, b) => (a.date < b.date ? -1 : 1))
  return out
}
