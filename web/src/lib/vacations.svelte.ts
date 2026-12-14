// Urlaubsmodus: Zeiträume über die Offline-Warteschlange (Regel 5). Pausiert Streaks und Erinnerungen.
import { engine } from './sync.svelte'
import { auth } from './auth.svelte'
import { vacationDays } from './streaks'

const C = 'core_vacations'

export interface Vacation {
  id: string
  user: string
  from: string
  to: string
}

export const vacations = $state({ list: [] as Vacation[] })

async function refresh() {
  const me = auth.user?.id
  vacations.list = ((await engine.list(C)) as unknown as Vacation[]).filter((v) => v.user === me).sort((a, b) => (a.from < b.from ? 1 : -1))
}

export async function loadVacations(): Promise<void> {
  await refresh()
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
  }
}

/** Gültig: beide Tage gesetzt, Ende nicht vor Beginn, höchstens 366 Tage (wie der Server). */
export function validVacation(from: string, to: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return false
  return vacationDays([{ from, to }]).size <= 366
}

export async function addVacation(from: string, to: string): Promise<void> {
  await engine.create(C, { user: auth.user!.id, from, to })
  await refresh()
}

export async function removeVacation(v: Vacation): Promise<void> {
  await engine.remove(C, v.id)
  await refresh()
}

export function allVacationDays(): Set<string> {
  return vacationDays(vacations.list)
}

export async function afterSync(): Promise<void> {
  await refresh()
}
