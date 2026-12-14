// Gewichtsverlauf in der App: lesen und schreiben über die Offline-Warteschlange.
import { engine } from './sync.svelte'
import { auth } from './auth.svelte'
import { localDate } from './dates'
import { sortByDate, type Weight } from './weights'

const C = 'core_weights'

export const weights = $state({ list: [] as Weight[] })

async function refreshLocal() {
  weights.list = sortByDate((await engine.list(C)) as unknown as Weight[])
}

export async function loadWeights(): Promise<void> {
  await refreshLocal()
  await engine.pull(C, undefined, () => true)
  await refreshLocal()
}

/** Gewicht für einen Tag setzen: vorhandenen Eintrag ändern oder neu anlegen. */
export async function saveWeight(weight_kg: number, date: string = localDate()): Promise<void> {
  const existing = weights.list.find((w) => w.date === date)
  if (existing) await engine.update(C, existing.id, { weight_kg })
  else await engine.create(C, { user: auth.user!.id, date, weight_kg })
  await refreshLocal()
}

export async function deleteWeight(id: string): Promise<void> {
  await engine.remove(C, id)
  await refreshLocal()
}

/** Nach dem Abgleich den lokalen Stand neu lesen. */
export async function afterSync(): Promise<void> {
  await refreshLocal()
}
