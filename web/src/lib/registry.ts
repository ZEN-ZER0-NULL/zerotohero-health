// Modul-Register: Beschreibung eines Moduls und ihre Prüfung (Entscheidungen 2, 3, 8, 9).
// Diese Datei läuft im Browser und beim Bauen unter Node (Typen werden entfernt):
// keine Importe, keine Enums, nur reines TypeScript.

/** Farben aus der Palette des Kerns (Regel 11). */
export const ACCENTS = ['mauve', 'green', 'blue', 'peach', 'teal', 'sky', 'lavender', 'yellow', 'red', 'rosewater'] as const
export type Accent = (typeof ACCENTS)[number]

/** Eine Kennzahl, die ein Modul in core_metrics schreibt. Schlüssel: "<modul-id>.<name>". */
export type MetricDef = {
  key: string
  label: string
  unit: string
}

/** Kachel auf dem Dashboard. component = Dateiname ohne .svelte im Modulordner. */
export type TileDef = {
  id: string
  title: string
  component: string
}

/** Eintrag in der Navigationsleiste. page = Dateiname ohne .svelte im Modulordner. */
export type MenuDef = {
  label: string
  /** SVG-Pfad für ein 24×24-Icon (stroke) */
  icon: string
  page: string
}

/** Beschreibungsdatei eines Moduls: modules/<id>/modul.ts, Standard-Export. */
export type ModuleDescription = {
  id: string
  name: string
  version: string
  accent: Accent
  menu?: MenuDef
  tiles: TileDef[]
  provides: MetricDef[]
  /** Schlüssel von Kennzahlen anderer Module, die dieses Modul liest */
  reads: string[]
}

export const ID_PATTERN = /^[a-z][a-z0-9_]*$/
export const KEY_PATTERN = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/

export class RegistryError extends Error {
  problems: string[]
  constructor(problems: string[]) {
    super('Modul-Register ungültig:\n- ' + problems.join('\n- '))
    this.name = 'RegistryError'
    this.problems = problems
  }
}

/**
 * Prüft alle Modulbeschreibungen gemeinsam.
 * @param mods Beschreibungen, je mit dem Ordnernamen, aus dem sie stammen
 * @param hasFile prüft, ob eine Komponente im Modulordner existiert (beim Bauen gesetzt)
 * @throws RegistryError mit allen gefundenen Problemen
 */
export function validateModules(
  mods: { folder: string; description: ModuleDescription }[],
  hasFile?: (folder: string, component: string) => boolean,
): ModuleDescription[] {
  const problems: string[] = []
  const ids = new Set<string>()
  const provided = new Set<string>()

  for (const { folder, description: m } of mods) {
    const at = `Modul „${folder}“`
    if (!m || typeof m !== 'object') {
      problems.push(`${at}: modul.ts exportiert keine Beschreibung.`)
      continue
    }
    if (!ID_PATTERN.test(m.id ?? '')) problems.push(`${at}: id „${m.id}“ ist ungültig (a-z, 0-9, _).`)
    if (m.id === 'core') problems.push(`${at}: id „core“ ist für den Kern reserviert.`)
    if (m.id !== folder) problems.push(`${at}: id „${m.id}“ muss dem Ordnernamen entsprechen.`)
    if (ids.has(m.id)) problems.push(`${at}: id „${m.id}“ ist doppelt.`)
    ids.add(m.id)
    if (!m.name?.trim()) problems.push(`${at}: Name fehlt.`)
    if (!VERSION_PATTERN.test(m.version ?? '')) problems.push(`${at}: Version „${m.version}“ muss X.Y.Z sein.`)
    if (!(ACCENTS as readonly string[]).includes(m.accent)) problems.push(`${at}: Akzentfarbe „${m.accent}“ ist nicht in der Palette.`)

    if (m.menu) {
      if (!m.menu.label?.trim()) problems.push(`${at}: Menüeintrag ohne Beschriftung.`)
      if (hasFile && !hasFile(folder, m.menu.page)) problems.push(`${at}: Seite „${m.menu.page}.svelte“ fehlt.`)
    }
    const tileIds = new Set<string>()
    for (const t of m.tiles ?? []) {
      if (tileIds.has(t.id)) problems.push(`${at}: Kachel „${t.id}“ ist doppelt.`)
      tileIds.add(t.id)
      if (hasFile && !hasFile(folder, t.component)) problems.push(`${at}: Kachel „${t.component}.svelte“ fehlt.`)
    }
    for (const k of m.provides ?? []) {
      if (!KEY_PATTERN.test(k.key)) problems.push(`${at}: Kennzahl „${k.key}“ ist ungültig (modul.kennzahl).`)
      else if (k.key.split('.')[0] !== m.id) problems.push(`${at}: Kennzahl „${k.key}“ muss mit „${m.id}.“ beginnen.`)
      if (provided.has(k.key)) problems.push(`${at}: Kennzahl „${k.key}“ ist doppelt.`)
      provided.add(k.key)
    }
  }
  // gelesene Kennzahlen erst prüfen, wenn alle gelieferten bekannt sind
  for (const { folder, description: m } of mods) {
    for (const r of m?.reads ?? []) {
      if (!provided.has(r)) problems.push(`Modul „${folder}“: liest „${r}“, das kein Modul liefert.`)
    }
  }
  if (problems.length) throw new RegistryError(problems)
  return mods.map((x) => x.description).sort((a, b) => a.id.localeCompare(b.id))
}

/** Module, die der Admin für die Instanz abgeschaltet hat, herausfiltern. Ohne Eintrag: an. */
export function availableModules(mods: ModuleDescription[], disabled: ReadonlySet<string>): ModuleDescription[] {
  return mods.filter((m) => !disabled.has(m.id))
}

export function menuEntries(mods: ModuleDescription[]): { module: string; label: string; icon: string; page: string; accent: Accent }[] {
  return mods.flatMap((m) => (m.menu ? [{ module: m.id, accent: m.accent, ...m.menu }] : []))
}

export function dashboardTiles(mods: ModuleDescription[]): { module: string; accent: Accent; tile: TileDef }[] {
  return mods.flatMap((m) => m.tiles.map((tile) => ({ module: m.id, accent: m.accent, tile })))
}

/** Katalog für den Server: welche Kennzahlen jedes Modul schreiben darf. */
export function metricCatalog(mods: ModuleDescription[]): Record<string, string[]> {
  return Object.fromEntries(mods.map((m) => [m.id, m.provides.map((p) => p.key)]))
}
