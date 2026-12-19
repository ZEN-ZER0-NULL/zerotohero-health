// Selbst gekochte Gerichte (Rezepte) und das Lob dafür: reine Rechnung ohne Svelte und ohne Netz.
// Zutaten werden roh eingetragen, nach dem Kochen das Gesamtgewicht des fertigen Gerichts.
// Daraus ergeben sich die Werte je 100 g des fertigen Gerichts (docs/berechnungen.md, „Selbst gekocht“).
import { NUTRIENTS, round, scale, type Food, type Nutrients, type Veg } from './foods'
import { addDays } from '../../web/src/lib/dates'

/** Eine Zutat mit ihren Werten je 100 g/ml zum Zeitpunkt des Eintragens. */
export interface RecipeItem extends Nutrients {
  /** ID des Lebensmittels; leer, wenn es nicht mehr da ist */
  food: string
  name: string
  amount: number
  unit: 'g' | 'ml'
  veg?: Veg
  allergens?: string[] | null
}

export interface Recipe {
  items: RecipeItem[]
  /** Gewicht des fertigen Gerichts in g; 0 = noch nicht gewogen */
  cooked_g: number
}

/** Höchstzahl der Zutaten eines Rezepts (begrenzt auch die Größe des gespeicherten JSON). */
export const MAX_ITEMS = 60

export const isRecipe = (f: Pick<Food, 'recipe'> | null | undefined): boolean => !!f?.recipe && Array.isArray(f.recipe.items)

/** Zutat aus einem Lebensmittel und der rohen Menge. */
export function itemFromFood(food: Food, amount: number): RecipeItem {
  const per100 = Object.fromEntries(NUTRIENTS.map((n) => [n, Number(food[n]) || 0])) as unknown as Nutrients
  return {
    food: food.id,
    name: food.brand ? `${food.name} (${food.brand})` : food.name,
    amount,
    unit: food.unit === 'ml' ? 'ml' : 'g',
    veg: food.veg || '',
    allergens: food.allergens === undefined ? null : food.allergens,
    ...per100,
  }
}

/** Rohgewicht aller Zutaten in g. Milliliter zählen wie Gramm (Annahme: Dichte etwa 1, wie Wasser). */
export function rawWeight(items: Pick<RecipeItem, 'amount'>[]): number {
  return round(items.reduce((s, i) => s + (Number(i.amount) || 0), 0), 1)
}

/** Nährwerte des ganzen Gerichts: Summe der Zutaten (roh). */
export function recipeTotals(items: RecipeItem[]): Nutrients {
  const out = Object.fromEntries(NUTRIENTS.map((n) => [n, 0])) as unknown as Nutrients
  for (const i of items) {
    const v = scale(i, i.amount)
    for (const n of NUTRIENTS) out[n] += v[n]
  }
  for (const n of NUTRIENTS) out[n] = round(out[n], n === 'kcal' ? 0 : 1)
  return out
}

/** Gewicht, auf das gerechnet wird: das gewogene Endgewicht, sonst das Rohgewicht. */
export function basisWeight(recipe: Recipe): number {
  return recipe.cooked_g > 0 ? recipe.cooked_g : rawWeight(recipe.items)
}

/**
 * Werte je 100 g des fertigen Gerichts: Summe der Zutaten × 100 / Endgewicht.
 * Verdampft beim Kochen Wasser, steigen die Werte je 100 g; die Summe des Gerichts bleibt gleich.
 * kcal mit einer, sonst zwei Nachkommastellen (wie per100FromPortion).
 */
export function recipePer100(recipe: Recipe): Nutrients {
  const w = basisWeight(recipe)
  const out = {} as Nutrients
  for (const n of NUTRIENTS) {
    const sum = recipe.items.reduce((s, i) => s + ((Number(i[n]) || 0) * (Number(i.amount) || 0)) / 100, 0)
    out[n] = w > 0 ? round((sum * 100) / w, n === 'kcal' ? 1 : 2) : 0
  }
  return out
}

/**
 * Vegan/vegetarisch des Gerichts: die strengste Angabe der Zutaten trifft nicht zu, sobald eine
 * Zutat weniger erfüllt. Fehlt bei einer Zutat die Angabe, bleibt das Gericht ohne Angabe.
 */
export function recipeVeg(items: Pick<RecipeItem, 'veg'>[]): Veg {
  if (!items.length || items.some((i) => !i.veg)) return ''
  if (items.some((i) => i.veg === 'no')) return 'no'
  if (items.some((i) => i.veg === 'vegetarian')) return 'vegetarian'
  return 'vegan'
}

/** Allergene des Gerichts: alle der Zutaten; fehlt bei einer Zutat die Angabe, keine Angabe (null). */
export function recipeAllergens(items: Pick<RecipeItem, 'allergens'>[]): string[] | null {
  if (!items.length || items.some((i) => !Array.isArray(i.allergens))) return null
  return [...new Set(items.flatMap((i) => i.allergens || []))].sort()
}

// ---------------------------------------------------------------------------
// Lob für Selbstgekochtes
// ---------------------------------------------------------------------------

/** Tage mit mindestens einer selbst gekochten Mahlzeit. */
export function cookedDays(entries: { date: string; homemade?: boolean }[]): Set<string> {
  return new Set(entries.filter((e) => e.homemade).map((e) => e.date))
}

/**
 * Koch-Serie: Tage in Folge mit mindestens einer selbst gekochten Mahlzeit, bis heute.
 * Heute ohne Selbstgekochtes bricht nichts, solange der Tag läuft (wie die Streaks im Kern).
 */
export function cookStreak(days: ReadonlySet<string>, today: string): number {
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

/** Wechselnder Lob-Satz: nie zweimal derselbe hintereinander. */
export function nextPraise(count: number, last: number, random: () => number = Math.random): number {
  if (count <= 1) return 0
  if (last < 0 || last >= count) return Math.floor(random() * count)
  const i = Math.floor(random() * (count - 1))
  return i >= last ? i + 1 : i
}
