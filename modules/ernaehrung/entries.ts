// Einträge: reine Rechenfunktionen ohne Svelte und ohne Netz (Unit-Tests in tests/entries.test.ts).
import { NUTRIENTS, round, scale, type Food, type Nutrients } from './foods'
import { isRecipe } from './recipe'

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Meal = (typeof MEALS)[number]

export interface Entry extends Nutrients {
  id: string
  user: string
  /** leer = Schnelleintrag */
  food: string
  name: string
  /** lokaler Kalendertag YYYY-MM-DD (Regel 12) */
  date: string
  meal: Meal
  amount: number
  unit: 'g' | 'ml' | ''
  /** selbst gekocht (aus einem Rezept oder von Hand markiert) */
  homemade?: boolean
  changed?: number
}

export type EntryInput = Omit<Entry, 'id' | 'user' | 'changed'>

/** Eintrag aus Lebensmittel und Menge: Nährwerte werden beim Eintragen fest gespeichert. */
export function entryFromFood(food: Food, amount: number, meal: Meal, date: string): EntryInput {
  return {
    food: food.id,
    name: food.brand ? `${food.name} (${food.brand})` : food.name,
    date,
    meal,
    amount,
    unit: food.unit === 'ml' ? 'ml' : 'g',
    homemade: isRecipe(food),
    ...scale(food, amount),
  }
}

/** Schnelleintrag nur mit kcal (ohne Lebensmittel). */
export function quickEntry(name: string, kcal: number, meal: Meal, date: string): EntryInput {
  const zero = Object.fromEntries(NUTRIENTS.map((n) => [n, 0])) as unknown as Nutrients
  return { ...zero, kcal: Math.round(kcal), food: '', name: name.trim(), date, meal, amount: 0, unit: '', homemade: false }
}

/** Summen eines Tages (kcal ganzzahlig, sonst eine Stelle). */
export function totals(entries: Pick<Entry, keyof Nutrients>[]): Nutrients {
  const out = {} as Nutrients
  for (const n of NUTRIENTS) out[n] = round(entries.reduce((s, e) => s + (Number(e[n]) || 0), 0), n === 'kcal' ? 0 : 1)
  return out
}

export function forDay<T extends Pick<Entry, 'date'>>(entries: T[], date: string): T[] {
  return entries.filter((e) => e.date === date)
}

export function byMeal<T extends Pick<Entry, 'meal' | 'name'>>(entries: T[]): Record<Meal, T[]> {
  const out = { breakfast: [], lunch: [], dinner: [], snack: [] } as Record<Meal, T[]>
  for (const e of entries) (out[e.meal] || out.snack).push(e)
  return out
}

/** Kopien von Einträgen für einen anderen Tag (ohne ID; die vergibt die Warteschlange). */
export function copyTo(entries: Entry[], date: string, meal?: Meal): EntryInput[] {
  return entries.map((e) => ({
    food: e.food,
    name: e.name,
    date,
    meal: meal || e.meal,
    amount: e.amount,
    unit: e.unit,
    homemade: !!e.homemade,
    ...(Object.fromEntries(NUTRIENTS.map((n) => [n, e[n]])) as unknown as Nutrients),
  }))
}

/** Zuletzt gegessene Lebensmittel, neueste zuerst, ohne Doppelte. */
export function recentFoodIds(entries: Pick<Entry, 'food' | 'date' | 'changed'>[], limit = 10): string[] {
  const sorted = [...entries].filter((e) => e.food).sort((a, b) => (b.date === a.date ? (b.changed || 0) - (a.changed || 0) : b.date < a.date ? -1 : 1))
  const out: string[] = []
  for (const e of sorted) if (!out.includes(e.food) && out.push(e.food) >= limit) break
  return out
}
