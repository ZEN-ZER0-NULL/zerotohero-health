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
  /**
   * Bereich auf dem Dashboard (Plan, Abschnitt Dashboard): "goal" steht ganz oben über den Streaks
   * (Fortschritt zum Ziel, Entscheidung 47), "today" unter den Streaks (etwa Training, Kalorienbudget),
   * "more" nach „Fortschritt“. Standard: "more".
   */
  area?: 'goal' | 'today' | 'more'
  /** Reihenfolge im Bereich über alle Module: kleinere Zahl zuerst. Standard: 100, dann Modul-Reihenfolge. */
  order?: number
  /** Breite im Kachelraster unter „Heute“: "wide" nimmt die ganze Zeile und steht oben. Standard: halbe Breite. */
  size?: 'half' | 'wide'
  /** Eigene Farbe der Kachel aus der Palette, etwa Wasser in Ernährung. Standard: Akzentfarbe des Moduls. */
  accent?: Accent
}

/** Eintrag in der Navigationsleiste. page = Dateiname ohne .svelte im Modulordner. */
export type MenuDef = {
  label: string
  /** SVG-Pfad für ein 24×24-Icon (stroke) */
  icon: string
  page: string
}

/**
 * Sicherheitsfrage mit Ja/Nein-Antwort. Den Rahmen stellt der Kern, die Frage das Modul.
 * hint erscheint bei „Ja“. Hinweise verweisen auf ärztlichen Rat, sie stellen keine Diagnose (Regel 8).
 */
export type SafetyQuestion = {
  id: string
  question: string
  hint: string
}

/** Schritt eines Moduls in der Einrichtung, nach den Schritten des Kerns. */
export type OnboardingStep = {
  id: string
  title: string
  text?: string
  safety?: SafetyQuestion[]
  /**
   * Eigene Komponente des Moduls (Dateiname ohne .svelte im Modulordner), etwa für Tempo oder
   * Ernährungsform. Sie bekommt die Prop `onvalidate` (siehe OnboardingStepProps).
   */
  component?: string
}

/**
 * Props einer Einrichtungs-Komponente. Die Komponente meldet mit onvalidate eine Funktion an;
 * die Einrichtung ruft sie vor „Weiter“ auf. Sie prüft, speichert die Angaben des Moduls
 * (über die Warteschlange) und gibt true zurück, wenn es weitergehen darf.
 */
export type OnboardingStepProps = {
  onvalidate: (fn: () => boolean | Promise<boolean>) => void
  /** Ziel aus dem vorigen Schritt der Einrichtung (das Profil wird erst am Ende gespeichert) */
  goal: 'lose' | 'maintain' | 'gain' | ''
  /**
   * Angaben aus den vorigen Schritten, noch nicht gespeichert: für eine Vorschau wie das Zieldatum
   * (Entscheidung 47). Sicherheitsantworten nur die des eigenen Moduls, ohne Präfix. Fehlt, wo unbekannt.
   */
  body?: OnboardingBody
}

export type OnboardingBody = {
  weightKg: number | null
  targetKg: number | null
  sex: 'female' | 'male' | null
  heightCm: number | null
  birthYear: number | null
  activity: number | null
  safety: Record<string, boolean>
}

/**
 * Streak eines Moduls (Plan, „Streaks und Motivation“). Gerechnet wird im Kern aus Kennzahlen
 * des Moduls: Ein Tag zählt, wenn es für `key` an diesem Tag einen Wert gibt.
 * - period "day": Tage in Folge, kein Puffer
 * - period "week": Wochen in Folge (Mo–So), in denen die Zahl dieser Tage das Ziel aus `goalKey`
 *   erreicht; optional ein Joker (Entscheidung 37)
 */
export type StreakDef = (
  | { label: string; key: string; period: 'day' }
  | { label: string; key: string; period: 'week'; goalKey: string; joker?: { short: number; every: number } }
) & {
  /** Kennung, wenn ein Modul mehrere Streaks anmeldet (ab der zweiten Pflicht), z. B. "kochen" */
  id?: string
}

/**
 * Zeile im Wochenbericht des Kerns, aus einer eigenen Kennzahl über die Tage Mo–So.
 * agg "days": Tage mit Wert (mit goalKey: „x von Ziel“), "avg": Mittel der Tage mit Wert, "sum": Summe.
 */
export type ReportLine = { label: string; key: string; agg: 'days' | 'avg' | 'sum'; unit?: string; goalKey?: string }

/**
 * Erinnerung per Push (Plan, Erinnerungen). Der Server schickt sie um `time` (Ortszeit der Person,
 * "HH:MM"), wenn es am lokalen Tag für die eigene Kennzahl `unless` noch keinen Wert gibt.
 * Standardmäßig aus; die Person schaltet sie ein und kann die Uhrzeit ändern.
 */
export type ReminderDef = { id: string; title: string; text: string; time: string; unless: string }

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
  /** eigene Schritte in der Einrichtung */
  onboarding?: OnboardingStep[]
  /** Streak des Moduls, aus eigenen Kennzahlen; mehrere als Liste (die erste ist die Haupt-Streak) */
  streak?: StreakDef | StreakDef[]
  /** Zeilen im Wochenbericht, aus eigenen Kennzahlen */
  report?: ReportLine[]
  /** Erinnerungen per Push, Bedingung über eine eigene Kennzahl */
  reminders?: ReminderDef[]
}

/** Kennzahlen, die der Kern selbst liefert (Entscheidung 12). Module dürfen sie lesen. */
export const CORE_METRICS: MetricDef[] = [{ key: 'core.gewicht_kg', label: 'Gewicht', unit: 'kg' }]

export const ID_PATTERN = /^[a-z][a-z0-9_]*$/
export const KEY_PATTERN = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/
/** Uhrzeit "HH:MM", 00:00 bis 23:59 */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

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
  const core = new Set(CORE_METRICS.map((k) => k.key))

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
      if (t.area !== undefined && t.area !== 'goal' && t.area !== 'today' && t.area !== 'more') problems.push(`${at}: Kachel „${t.id}“ hat einen unbekannten Bereich „${t.area}“.`)
      if (t.accent !== undefined && !(ACCENTS as readonly string[]).includes(t.accent)) problems.push(`${at}: Kachel „${t.id}“ hat eine Farbe außerhalb der Palette.`)
      if (t.size !== undefined && t.size !== 'half' && t.size !== 'wide') problems.push(`${at}: Kachel „${t.id}“ hat eine unbekannte Breite „${t.size}“.`)
      if (t.order !== undefined && !(Number.isInteger(t.order) && t.order >= 0)) problems.push(`${at}: Kachel „${t.id}“ hat eine ungültige Reihenfolge.`)
    }
    const stepIds = new Set<string>()
    const questionIds = new Set<string>()
    for (const st of m.onboarding ?? []) {
      if (!ID_PATTERN.test(st.id ?? '')) problems.push(`${at}: Einrichtungsschritt „${st.id}“ ist ungültig (a-z, 0-9, _).`)
      if (stepIds.has(st.id)) problems.push(`${at}: Einrichtungsschritt „${st.id}“ ist doppelt.`)
      stepIds.add(st.id)
      if (!st.title?.trim()) problems.push(`${at}: Einrichtungsschritt „${st.id}“ ohne Titel.`)
      if (st.component && hasFile && !hasFile(folder, st.component)) problems.push(`${at}: Einrichtungsschritt „${st.component}.svelte“ fehlt.`)
      for (const q of st.safety ?? []) {
        if (!ID_PATTERN.test(q.id ?? '')) problems.push(`${at}: Sicherheitsfrage „${q.id}“ ist ungültig (a-z, 0-9, _).`)
        if (questionIds.has(q.id)) problems.push(`${at}: Sicherheitsfrage „${q.id}“ ist doppelt.`)
        questionIds.add(q.id)
        if (!q.question?.trim() || !q.hint?.trim()) problems.push(`${at}: Sicherheitsfrage „${q.id}“ braucht Frage und Hinweis.`)
      }
    }
    const streakIds = new Set<string>()
    for (const [i, st] of streakList(m).entries()) {
      const own = (k: string) => (m.provides ?? []).some((p) => p.key === k)
      if (st.id !== undefined || i > 0) {
        if (!ID_PATTERN.test(st.id ?? '')) problems.push(`${at}: Streak „${st.id ?? ''}“ braucht eine Kennung (a-z, 0-9, _).`)
        else if (streakIds.has(st.id!)) problems.push(`${at}: Streak „${st.id}“ ist doppelt.`)
        streakIds.add(st.id ?? '')
      }
      if (!st.label?.trim()) problems.push(`${at}: Streak ohne Bezeichnung.`)
      if (!own(st.key)) problems.push(`${at}: Streak zählt „${st.key}“, das das Modul nicht liefert.`)
      if (st.period === 'week') {
        if (!own(st.goalKey)) problems.push(`${at}: Wochenziel „${st.goalKey}“ liefert das Modul nicht.`)
        const j = st.joker
        if (j && !(Number.isInteger(j.short) && j.short >= 1 && Number.isInteger(j.every) && j.every >= 1)) problems.push(`${at}: Joker der Streak ist ungültig.`)
      } else if (st.period !== 'day') problems.push(`${at}: Streak mit unbekanntem Zeitraum „${(st as { period: string }).period}“.`)
    }
    for (const r of m.report ?? []) {
      const own = (k: string) => (m.provides ?? []).some((p) => p.key === k)
      if (!r.label?.trim()) problems.push(`${at}: Zeile im Wochenbericht ohne Bezeichnung.`)
      if (!own(r.key)) problems.push(`${at}: Wochenbericht nutzt „${r.key}“, das das Modul nicht liefert.`)
      if (r.goalKey && !own(r.goalKey)) problems.push(`${at}: Wochenbericht nutzt Ziel „${r.goalKey}“, das das Modul nicht liefert.`)
      if (!['days', 'avg', 'sum'].includes(r.agg)) problems.push(`${at}: Wochenbericht mit unbekannter Rechnung „${r.agg}“.`)
    }
    const reminderIds = new Set<string>()
    for (const r of m.reminders ?? []) {
      if (!ID_PATTERN.test(r.id ?? '')) problems.push(`${at}: Erinnerung „${r.id}“ ist ungültig (a-z, 0-9, _).`)
      if (reminderIds.has(r.id)) problems.push(`${at}: Erinnerung „${r.id}“ ist doppelt.`)
      reminderIds.add(r.id)
      if (!r.title?.trim() || !r.text?.trim()) problems.push(`${at}: Erinnerung „${r.id}“ braucht Titel und Text.`)
      else if (r.title.length > 60 || r.text.length > 160) problems.push(`${at}: Erinnerung „${r.id}“: Titel höchstens 60, Text höchstens 160 Zeichen.`)
      if (!TIME_PATTERN.test(r.time ?? '')) problems.push(`${at}: Erinnerung „${r.id}“ braucht eine Uhrzeit HH:MM.`)
      if (!(m.provides ?? []).some((p) => p.key === r.unless)) problems.push(`${at}: Erinnerung „${r.id}“ prüft „${r.unless}“, das das Modul nicht liefert.`)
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
      if (!provided.has(r) && !core.has(r)) problems.push(`Modul „${folder}“: liest „${r}“, das kein Modul liefert.`)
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
  return mods.flatMap((m) => m.tiles.map((tile) => ({ module: m.id, accent: tile.accent ?? m.accent, tile })))
}

/** Kacheln eines Bereichs, nach `order` (Standard 100), bei Gleichstand in Modul-Reihenfolge. */
export function tilesIn<T extends { tile: TileDef }>(tiles: T[], area: 'goal' | 'today' | 'more'): T[] {
  return tiles.filter((t) => (t.tile.area ?? 'more') === area).sort((a, b) => (a.tile.order ?? 100) - (b.tile.order ?? 100))
}

/**
 * Breite im Kachelraster (zwei Spalten): breite Kacheln nehmen die ganze Zeile; eine halbe Kachel ohne
 * Nachbarn in ihrer Zeile auch, damit keine Lücke bleibt. Die Reihenfolge bleibt, wie sie ist.
 */
export function tileSpans<T extends { tile: TileDef }>(tiles: T[]): ('half' | 'full')[] {
  const out: ('half' | 'full')[] = []
  let i = 0
  while (i < tiles.length) {
    const wide = (t: T | undefined) => !t || t.tile.size === 'wide'
    if (wide(tiles[i])) {
      out.push('full')
      i++
    } else if (wide(tiles[i + 1])) {
      out.push('full')
      i++
    } else {
      out.push('half', 'half')
      i += 2
    }
  }
  return out
}

/** Katalog für den Server: welche Kennzahlen jedes Modul schreiben darf. */
export function metricCatalog(mods: ModuleDescription[]): Record<string, string[]> {
  return Object.fromEntries(mods.map((m) => [m.id, m.provides.map((p) => p.key)]))
}

/** Darf das Modul diese Kennzahl lesen? Nur was es in `reads` angibt oder selbst liefert (Entscheidung 3). */
export function mayReadMetric(mods: ModuleDescription[], module: string, key: string): boolean {
  const m = mods.find((x) => x.id === module)
  return !!m && (m.reads.includes(key) || m.provides.some((p) => p.key === key))
}

/** Schlüssel einer Sicherheitsantwort im Profil: "<modul>.<frage>" */
export function safetyKey(module: string, question: string): string {
  return `${module}.${question}`
}

/** Einrichtungsschritte der gewählten Module, in Modul-Reihenfolge. */
export function onboardingSteps(mods: ModuleDescription[]): { module: string; accent: Accent; step: OnboardingStep }[] {
  return mods.flatMap((m) => (m.onboarding ?? []).map((step) => ({ module: m.id, accent: m.accent, step })))
}

/** Streaks eines Moduls als Liste (eine einzelne oder mehrere angemeldet). */
export function streakList(m: Pick<ModuleDescription, 'streak'>): StreakDef[] {
  return !m.streak ? [] : Array.isArray(m.streak) ? m.streak : [m.streak]
}

/** Streaks der Module, in Modul-Reihenfolge; je Modul die Haupt-Streak zuerst. */
export function streakDefs(mods: ModuleDescription[]): { module: string; accent: Accent; streak: StreakDef }[] {
  return mods.flatMap((m) => streakList(m).map((streak) => ({ module: m.id, accent: m.accent, streak })))
}

/** Zeilen des Wochenberichts der Module, in Modul-Reihenfolge. */
export function reportLines(mods: ModuleDescription[]): { module: string; accent: Accent; line: ReportLine }[] {
  return mods.flatMap((m) => (m.report ?? []).map((line) => ({ module: m.id, accent: m.accent, line })))
}

/** Bezeichnung und Einheit einer Kennzahl (Kern oder Modul), für Kalender und Bericht. */
export function metricLabel(mods: ModuleDescription[], key: string): MetricDef | null {
  return [...CORE_METRICS, ...mods.flatMap((m) => m.provides)].find((d) => d.key === key) ?? null
}

/** Erinnerungen der Module, in Modul-Reihenfolge. key = "<modul>.<id>" */
export function reminderDefs(mods: ModuleDescription[]): { module: string; key: string; accent: Accent; reminder: ReminderDef }[] {
  return mods.flatMap((m) => (m.reminders ?? []).map((reminder) => ({ module: m.id, key: `${m.id}.${reminder.id}`, accent: m.accent, reminder })))
}

/** Katalog der Erinnerungen für den Server, nach Schlüssel "<modul>.<id>". */
export function reminderCatalog(mods: ModuleDescription[]): Record<string, { module: string; title: string; text: string; time: string; unless: string }> {
  return Object.fromEntries(
    reminderDefs(mods).map((d) => [d.key, { module: d.module, title: d.reminder.title, text: d.reminder.text, time: d.reminder.time, unless: d.reminder.unless }]),
  )
}
