// Lebensmittel: Typen, Nährwerte, Suche und Filter nach Ernährungsform (aus NutriFree, angepasst).
// Reiner Code ohne Svelte und ohne Netz, damit er sich direkt testen lässt.
import type { Recipe } from './recipe'

export const NUTRIENTS = ['kcal', 'protein', 'fat', 'carbs', 'sugar', 'fiber', 'salt'] as const
export type Nutrient = (typeof NUTRIENTS)[number]
export type Nutrients = Record<Nutrient, number>

export type Source = 'off' | 'usda' | 'bls' | 'custom'
export type Veg = 'vegan' | 'vegetarian' | 'no' | ''
export type Diet = 'mixed' | 'pescetarian' | 'vegetarian' | 'vegan'

export interface Food extends Nutrients {
  id: string
  /** leer = gemeinsamer Katalog */
  user: string
  name: string
  brand: string
  barcode: string
  source: Source
  based_on?: string
  unit: 'g' | 'ml' | ''
  serving_g: number
  serving_label: string
  allergens?: string[] | null
  veg?: Veg
  nutriscore?: 'a' | 'b' | 'c' | 'd' | 'e' | ''
  /** selbst gekochtes Gericht: Zutaten (roh) und Endgewicht; die Werte je 100 g gelten fürs fertige Gericht */
  recipe?: Recipe | null
}

/** Hauptallergene nach LMIV Anhang II, Schlüssel wie bei Open Food Facts. */
export const ALLERGENS: { id: string; label: string }[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'crustaceans', label: 'Krebstiere' },
  { id: 'eggs', label: 'Eier' },
  { id: 'fish', label: 'Fisch' },
  { id: 'peanuts', label: 'Erdnüsse' },
  { id: 'soybeans', label: 'Soja' },
  { id: 'milk', label: 'Milch (Laktose)' },
  { id: 'nuts', label: 'Schalenfrüchte (Nüsse)' },
  { id: 'celery', label: 'Sellerie' },
  { id: 'mustard', label: 'Senf' },
  { id: 'sesame-seeds', label: 'Sesam' },
  { id: 'sulphur-dioxide-and-sulphites', label: 'Sulfite' },
  { id: 'lupin', label: 'Lupinen' },
  { id: 'molluscs', label: 'Weichtiere' },
]

export const isCatalog = (f: Pick<Food, 'user'>) => !f.user

export function round(v: number, digits: number): number {
  const f = 10 ** digits
  return Math.round((Number(v) || 0) * f) / f
}

/** Nährwerte für eine Menge aus Werten je 100 g/ml (kcal ganzzahlig, sonst eine Stelle). */
export function scale(per100: Partial<Nutrients>, amount: number): Nutrients {
  const factor = (Number(amount) || 0) / 100
  const out = {} as Nutrients
  for (const n of NUTRIENTS) out[n] = round((Number(per100[n]) || 0) * factor, n === 'kcal' ? 0 : 1)
  return out
}

/**
 * Werte je Portion auf je 100 g/ml umrechnen (Dreisatz), z. B. für ein eigenes Rezept.
 * kcal mit einer, sonst zwei Nachkommastellen, damit beim Zurückrechnen kaum etwas verloren geht.
 */
export function per100FromPortion(perPortion: Partial<Nutrients>, portion: number): Nutrients {
  const factor = portion > 0 ? 100 / portion : 0
  const out = {} as Nutrients
  for (const n of NUTRIENTS) out[n] = round((Number(perPortion[n]) || 0) * factor, n === 'kcal' ? 1 : 2)
  return out
}

/** Zahl mit deutschem Komma. */
export function fmt(v: number, digits = 1): string {
  return (Number(v) || 0).toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

/** Zahl aus einem Eingabefeld (Komma oder Punkt); NaN wenn keine Zahl, leer = 0. */
export function parseNumber(s: string): number {
  const t = s.trim().replace(',', '.')
  if (t === '') return 0
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN
}

/** Barcode: 8 bis 14 Ziffern (EAN-8, EAN-13, UPC, GTIN-14). */
export const isValidBarcode = (code: string) => /^[0-9]{8,14}$/.test(code)

/**
 * PocketBase-Filter für die Suche: alle Wörter müssen in Name oder Marke vorkommen.
 * Anführungszeichen und Backslashes werden entfernt, damit die Eingabe den Filter nicht verändert.
 */
export function searchFilter(q: string): string {
  const words = q
    .replace(/["'\\]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0)
    .slice(0, 5)
  return words.map((w) => `(name ~ "${w}" || brand ~ "${w}")`).join(' && ')
}

/**
 * Trefferliste sortieren: eigene Lebensmittel zuerst, dann Name beginnt mit der Suche, dann kürzere Namen.
 * Eigene Fassungen verdecken das Katalog-Original (based_on).
 */
export function rankResults(q: string, foods: Food[]): Food[] {
  const s = q.trim().toLowerCase()
  const hidden = new Set(foods.filter((f) => !isCatalog(f) && f.based_on).map((f) => f.based_on))
  const score = (f: Food) => (isCatalog(f) ? 2 : 0) + (f.name.toLowerCase().startsWith(s) ? 0 : 1)
  const seen = new Set<string>()
  return foods
    .filter((f) => !(isCatalog(f) && hidden.has(f.id)))
    .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
    .sort((a, b) => score(a) - score(b) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'de'))
}

/** Passt ein Lebensmittel nicht zu Ernährungsform oder Unverträglichkeiten? */
export interface Fit {
  conflicts: string[]
  /** keine Angaben zu Allergenen bzw. vegan/vegetarisch vorhanden */
  unknown: boolean
}

const allergenLabel = (id: string) => ALLERGENS.find((a) => a.id === id)?.label || id

export function fit(food: Pick<Food, 'name' | 'brand' | 'allergens' | 'veg'>, diet: Diet | '' | undefined, avoid: string[] | null | undefined): Fit {
  const conflicts: string[] = []
  const list = avoid || []
  const known = new Set(ALLERGENS.map((a) => a.id))
  const tags = food.allergens || []
  for (const a of list) if (known.has(a) && tags.includes(a)) conflicts.push(allergenLabel(a))
  // eigene Begriffe im Namen suchen, z. B. „Koriander“
  const text = `${food.name} ${food.brand || ''}`.toLowerCase()
  for (const a of list) if (!known.has(a) && a.trim().length >= 3 && text.includes(a.trim().toLowerCase())) conflicts.push(a.trim())
  const veg = food.veg || ''
  if (diet === 'vegan' && (veg === 'vegetarian' || veg === 'no')) conflicts.push('nicht vegan')
  if (diet === 'vegetarian' && veg === 'no') conflicts.push('nicht vegetarisch')
  if (diet === 'pescetarian' && veg === 'no') conflicts.push('evtl. Fleisch')
  const needsVeg = diet === 'vegan' || diet === 'vegetarian' || diet === 'pescetarian'
  const needsAllergens = list.some((a) => known.has(a))
  const unknown = (needsVeg && !veg) || (needsAllergens && !food.allergens)
  return { conflicts, unknown }
}
