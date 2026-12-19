// Lebensmittel in der App: Suche im Katalog (Server), eigene Lebensmittel über die Warteschlange.
import { pb } from '../../web/src/lib/pb'
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { isOffline } from '../../web/src/lib/errors'
import { rankResults, searchFilter, type Food } from './foods'

const C = 'ernaehrung_foods'

export const foods = $state({ own: [] as Food[] })

async function refreshOwn() {
  const me = auth.user?.id
  foods.own = ((await engine.list(C)) as unknown as Food[]).filter((f) => f.user === me).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Eigene Lebensmittel vom Gerät lesen und mit dem Server abgleichen. */
export async function loadOwnFoods(): Promise<void> {
  await refreshOwn()
  const me = auth.user?.id
  if (!me) return
  await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
  await refreshOwn()
}

export type SearchResult = { items: Food[]; offline: boolean }

/** Suche in Katalog und eigenen Lebensmitteln. Ohne Netz nur in den eigenen. */
export async function searchFoods(q: string): Promise<SearchResult> {
  const filter = searchFilter(q)
  if (!filter) return { items: [], offline: false }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const local = foods.own.filter((f) => words.every((w) => `${f.name} ${f.brand}`.toLowerCase().includes(w)))
  try {
    const res = await pb.collection(C).getList<Food>(1, 30, { filter, sort: 'name', skipTotal: true, requestKey: null })
    return { items: rankResults(q, [...local, ...res.items]), offline: false }
  } catch (err) {
    if (isOffline(err)) return { items: rankResults(q, local), offline: true }
    throw err
  }
}

/**
 * Suche bei Open Food Facts über den eigenen Server, nur auf Knopfdruck (Open Food Facts verbietet
 * Suche beim Tippen). Treffer landen im Katalog und werden mit den bisherigen zusammengeführt.
 */
export async function searchOff(q: string, current: Food[]): Promise<Food[]> {
  const res = await pb.send<{ items: Food[] }>(`/api/ernaehrung/off-search?q=${encodeURIComponent(q.trim())}`, { method: 'GET', requestKey: null })
  return rankResults(q, [...current, ...res.items])
}

/** Barcode nachschlagen: eigenes Lebensmittel, Katalog, sonst Open Food Facts über den Server. */
export async function lookupBarcode(code: string): Promise<Food | null> {
  const mine = foods.own.find((f) => f.barcode === code)
  if (mine) return mine
  try {
    return await pb.send<Food>(`/api/ernaehrung/barcode/${encodeURIComponent(code)}`, { method: 'GET', requestKey: null })
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null
    throw err
  }
}

export type FoodInput = Omit<Food, 'id' | 'user' | 'source'>

export async function createFood(data: Partial<FoodInput>): Promise<Food> {
  const rec = await engine.create(C, { ...data, user: auth.user!.id, source: 'custom' })
  await refreshOwn()
  return rec as unknown as Food
}

export async function updateFood(food: Food, data: Partial<FoodInput>): Promise<Food> {
  const rec = await engine.update(C, food.id, data)
  await refreshOwn()
  return rec as unknown as Food
}

export async function deleteFood(food: Food): Promise<void> {
  await engine.remove(C, food.id)
  await refreshOwn()
}
