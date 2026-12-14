// Profil aus der Einrichtung: Typen, Grenzen, Prüfung und die Lese-Funktion für Module.
// Module lesen das Profil nur über profileFor() (Entscheidung 12), nie aus core_profiles.
import { safetyKey } from './registry'

export type Sex = 'female' | 'male'
export type Goal = 'lose' | 'maintain' | 'gain'
/** Aktivität in Beruf und Alltag, ohne Training (Entscheidung 4) */
export type Activity = 1 | 2 | 3 | 4 | 5

export type Profile = {
  id: string
  user: string
  birth_year: number
  sex: Sex | ''
  height_cm: number
  activity: number
  goal: Goal | ''
  /** 0 = nicht gesetzt */
  target_weight_kg: number
  modules: string[]
  safety: Record<string, boolean>
  onboarded: boolean
  /** Haftungshinweis bestätigt (ms); 0 oder fehlend = noch nicht */
  disclaimer_at?: number
}

/** Grenzen wie auf dem Server (Migration core_profiles). */
export const LIMITS = {
  birthYearMin: 1900,
  /** Mindestalter (Entscheidung 20), gerechnet nach Geburtsjahr */
  minAge: 16,
  heightMin: 100,
  heightMax: 250,
  weightMin: 20,
  weightMax: 500,
} as const

export const SEXES: Sex[] = ['female', 'male']
export const GOALS: Goal[] = ['lose', 'maintain', 'gain']
export const ACTIVITIES: Activity[] = [1, 2, 3, 4, 5]

export type ProfileInput = Pick<Profile, 'birth_year' | 'sex' | 'height_cm' | 'activity' | 'goal' | 'target_weight_kg'>
export type ProfileField = keyof ProfileInput

/** Prüft die Grunddaten. Gibt je Feld einen Fehlerschlüssel zurück, leer wenn alles stimmt. */
export function checkProfile(p: ProfileInput, year = new Date().getFullYear()): Partial<Record<ProfileField, string>> {
  const e: Partial<Record<ProfileField, string>> = {}
  if (!Number.isInteger(p.birth_year) || p.birth_year < LIMITS.birthYearMin || p.birth_year > year - LIMITS.minAge) e.birth_year = 'birth_year'
  if (!SEXES.includes(p.sex as Sex)) e.sex = 'sex'
  if (!(p.height_cm >= LIMITS.heightMin && p.height_cm <= LIMITS.heightMax)) e.height_cm = 'height_cm'
  if (!ACTIVITIES.includes(p.activity as Activity)) e.activity = 'activity'
  if (!GOALS.includes(p.goal as Goal)) e.goal = 'goal'
  if (p.target_weight_kg && !(p.target_weight_kg >= LIMITS.weightMin && p.target_weight_kg <= LIMITS.weightMax)) e.target_weight_kg = 'target_weight_kg'
  return e
}

/** Zahl aus einem Eingabefeld (Komma oder Punkt). NaN, wenn keine Zahl. Leer = 0. */
export function parseNumber(s: string): number {
  const t = s.trim().replace(',', '.')
  if (t === '') return 0
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}

/** Was ein Modul vom Profil sieht: Grunddaten, Ziel und nur die eigenen Sicherheitsantworten. */
export type ModuleProfile = {
  birthYear: number | null
  sex: Sex | null
  heightCm: number | null
  activity: Activity | null
  goal: Goal | null
  targetWeightKg: number | null
  /** Antworten auf die Sicherheitsfragen dieses Moduls, nach Frage-ID */
  safety: Record<string, boolean>
}

export function profileFor(p: Profile | null, module: string): ModuleProfile | null {
  if (!p) return null
  const prefix = safetyKey(module, '')
  const safety: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(p.safety ?? {})) if (k.startsWith(prefix)) safety[k.slice(prefix.length)] = v === true
  return {
    birthYear: p.birth_year || null,
    sex: SEXES.includes(p.sex as Sex) ? (p.sex as Sex) : null,
    heightCm: p.height_cm || null,
    activity: ACTIVITIES.includes(p.activity as Activity) ? (p.activity as Activity) : null,
    goal: GOALS.includes(p.goal as Goal) ? (p.goal as Goal) : null,
    targetWeightKg: p.target_weight_kg || null,
    safety,
  }
}

/** Module, die die Person nutzt: freigegeben von der Instanz und von ihr gewählt (Entscheidung 9). */
export function chosenModules<M extends { id: string }>(available: M[], chosen: readonly string[] | undefined): M[] {
  const set = new Set(chosen ?? [])
  return available.filter((m) => set.has(m.id))
}

/** Formularstand: Zahlen als Text, wie getippt. */
export type Draft = { birth_year: string; sex: string; height_cm: string; activity: number; goal: string; target_weight_kg: string }

export function draftFrom(p: Profile | null): Draft {
  const n = (v: number | undefined) => (v ? String(v).replace('.', ',') : '')
  return {
    birth_year: p?.birth_year ? String(p.birth_year) : '',
    sex: p?.sex ?? '',
    height_cm: n(p?.height_cm),
    activity: p?.activity ?? 0,
    goal: p?.goal ?? '',
    target_weight_kg: n(p?.target_weight_kg),
  }
}

/** Formular in Profilwerte umwandeln und prüfen. fields: nur diese Felder prüfen (Schritte der Einrichtung). */
export function readDraft(d: Draft, fields?: ProfileField[], year?: number): { value: ProfileInput; errors: Partial<Record<ProfileField, string>> } {
  const value: ProfileInput = {
    birth_year: parseNumber(d.birth_year),
    sex: d.sex as Sex | '',
    height_cm: parseNumber(d.height_cm),
    activity: d.activity,
    goal: d.goal as Goal | '',
    target_weight_kg: parseNumber(d.target_weight_kg),
  }
  const all = checkProfile(value, year)
  const errors: Partial<Record<ProfileField, string>> = {}
  for (const [k, v] of Object.entries(all) as [ProfileField, string][]) if (!fields || fields.includes(k)) errors[k] = v
  return { value, errors }
}
