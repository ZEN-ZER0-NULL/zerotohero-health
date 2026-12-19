// Trainings über die Warteschlange (Regel 5). Gewicht nur als Kennzahl core.gewicht_kg (Entscheidung 12).
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { readMetric, latest, type MetricPoint } from '../../web/src/lib/metrics.svelte'
import { burnedKcal, type Entry } from './training'

const C = 'bewegung_entries'

export const training = $state({ entries: [] as Entry[], weights: [] as MetricPoint[], loaded: false })

async function refresh() {
  const me = auth.user?.id
  training.entries = ((await engine.list(C)) as unknown as Entry[])
    .filter((r) => r.user === me)
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1))
}

export async function loadTraining(): Promise<void> {
  await refresh()
  training.weights = await readMetric('bewegung', 'core.gewicht_kg', { refresh: false })
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
    training.weights = await readMetric('bewegung', 'core.gewicht_kg')
  }
  training.loaded = true
}

/** Gewicht am Tag des Trainings (letzter Wert bis dahin), sonst null. */
export function weightOn(date: string): number | null {
  return latest(training.weights, date)?.value ?? null
}

export type EntryInput = Omit<Entry, 'id' | 'user' | 'kcal'>

/** Speichert ein Training; den Verbrauch rechnet das Gerät mit dem Gewicht dieses Tages. */
export async function saveEntry(data: EntryInput, existing?: Entry): Promise<void> {
  const kcal = burnedKcal(data.met, weightOn(data.date), data.minutes) ?? 0
  const row = { sets: 0, reps: 0, seconds: 0, distance_m: 0, watts: 0, exercise: '', ...data, kcal }
  if (existing) await engine.update(C, existing.id, row)
  else await engine.create(C, { user: auth.user!.id, ...row })
  await refresh()
}

export async function removeEntry(e: Entry): Promise<void> {
  await engine.remove(C, e.id)
  await refresh()
}

export async function afterSync(): Promise<void> {
  await refresh()
}
