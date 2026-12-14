// Module zur Laufzeit: eingebaute Module aus modules/ und der Schalter der Instanz (core_modules).
import type { Component } from 'svelte'
import { availableModules, menuEntries, dashboardTiles, validateModules, type ModuleDescription } from './registry'
import { pb } from './pb'
import { chosenModules } from './profile'
import { profile } from './profile.svelte'

const descriptions = import.meta.glob<{ default: ModuleDescription }>('../../../modules/*/modul.ts', { eager: true })
const components = import.meta.glob<{ default: Component }>('../../../modules/*/*.svelte', { eager: true })

const folderOf = (path: string) => path.split('/').at(-2) ?? ''
const fileOf = (path: string) => (path.split('/').at(-1) ?? '').replace(/\.svelte$/, '')

/** Alle eingebauten Module, geprüft. Beim Bauen prüft scripts/modules.ts dasselbe. */
export const installed: ModuleDescription[] = validateModules(
  Object.entries(descriptions).map(([path, m]) => ({ folder: folderOf(path), description: m.default })),
  (folder, c) => findComponent(folder, c) !== null,
)

export function findComponent(module: string, name: string): Component | null {
  for (const [path, m] of Object.entries(components)) {
    if (folderOf(path) === module && fileOf(path) === name) return m.default
  }
  return null
}

const CACHE = 'zth-modules-disabled'
type Row = { id: string; module: string; enabled: boolean }

function cached(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || '[]') as string[]
  } catch {
    return []
  }
}

/** Abgeschaltete Module der Instanz. Offline gilt der zuletzt geladene Stand. */
export const instance = $state({ disabled: cached(), loaded: false, error: '' })

let rows: Row[] = []

export async function loadInstanceModules(): Promise<void> {
  try {
    rows = (await pb.collection('core_modules').getFullList<Row>()).map((r) => ({ id: r.id, module: r.module, enabled: r.enabled }))
    instance.disabled = rows.filter((r) => !r.enabled).map((r) => r.module)
    localStorage.setItem(CACHE, JSON.stringify(instance.disabled))
    instance.loaded = true
  } catch {
    // offline: zuletzt bekannter Stand bleibt
  }
}

/** Nur für Admins: Modul für die Instanz an- oder ausschalten. */
export async function setInstanceModule(module: string, enabled: boolean): Promise<void> {
  const row = rows.find((r) => r.module === module)
  const saved = row
    ? await pb.collection('core_modules').update<Row>(row.id, { enabled })
    : await pb.collection('core_modules').create<Row>({ module, enabled })
  rows = [...rows.filter((r) => r.module !== module), { id: saved.id, module, enabled: saved.enabled }]
  instance.disabled = rows.filter((r) => !r.enabled).map((r) => r.module)
  localStorage.setItem(CACHE, JSON.stringify(instance.disabled))
}

/** Module, die der Admin für die Instanz freigegeben hat: daraus wählt jede Person. */
export function offered(): ModuleDescription[] {
  return availableModules(installed, new Set(instance.disabled))
}

/** Module der angemeldeten Person: freigegeben und von ihr gewählt (Entscheidung 9). */
export function active() {
  const mods = chosenModules(offered(), profile.current?.modules)
  return { mods, menu: menuEntries(mods), tiles: dashboardTiles(mods) }
}
