// Einträge und Favoriten in der App: lesen und schreiben über die Warteschlange des Kerns (Regel 5).
import { pb } from '../../web/src/lib/pb'
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { addDays, localDate } from '../../web/src/lib/dates'
import { isOffline } from '../../web/src/lib/errors'
import { readUserItem, writeUserItem } from '../../web/src/lib/userstorage'
import { copyTo, recentFoodIds, type Entry, type EntryInput, type Meal } from './entries'
import { foods } from './foods.svelte'
import type { Food } from './foods'

const E = 'ernaehrung_entries'
const FAV = 'ernaehrung_favorites'
/** So viele Tage zurück hält das Gerät Einträge vor (ältere bleiben auf dem Server). */
const KEEP_DAYS = 120
const CACHE_KEY = 'ernaehrung.foods'

export const diary = $state({ entries: [] as Entry[], favorites: [] as { id: string; food: string }[], cache: {} as Record<string, Food> })

const me = () => auth.user?.id || ''
const since = () => addDays(localDate(), -KEEP_DAYS)

/** Lebensmittel merken, damit Favoriten und „Zuletzt“ auch ohne Netz angezeigt werden. */
function remember(list: Food[]) {
  if (!list.length) return
  diary.cache = { ...diary.cache, ...Object.fromEntries(list.map((f) => [f.id, f])) }
  writeUserItem(CACHE_KEY, diary.cache)
}

async function refresh() {
  const u = me()
  diary.entries = ((await engine.list(E)) as unknown as Entry[]).filter((e) => e.user === u)
  diary.favorites = ((await engine.list(FAV)) as unknown as { id: string; user: string; food: string }[]).filter((f) => f.user === u)
}

/** Einträge und Favoriten vom Gerät lesen und mit dem Server abgleichen. */
export async function loadDiary(): Promise<void> {
  diary.cache = readUserItem<Record<string, Food>>(CACHE_KEY, {})
  await refresh()
  const u = me()
  if (!u) return
  const from = since()
  await engine.pull(E, `user = "${u}" && date >= "${from}"`, (r) => r.user === u && String(r.date) >= from)
  await engine.pull(FAV, `user = "${u}"`, (r) => r.user === u)
  await refresh()
  await refreshFoods([...diary.favorites.map((f) => f.food), ...recentFoodIds(diary.entries, 15)])
}

/** Lebensmittel zu IDs vom Server holen (für Favoriten und Zuletzt); ohne Netz bleibt der Cache. */
async function refreshFoods(ids: string[]) {
  const missing = [...new Set(ids)].filter(Boolean)
  if (!missing.length) return
  try {
    const filter = missing.map((id) => `id = "${id.replace(/[^a-z0-9]/g, '')}"`).join(' || ')
    remember(await pb.collection('ernaehrung_foods').getFullList<Food>({ filter, requestKey: null }))
  } catch (err) {
    if (!isOffline(err)) throw err
  }
}

export function foodById(id: string): Food | undefined {
  return foods.own.find((f) => f.id === id) || diary.cache[id]
}

export async function addEntry(data: EntryInput, food?: Food): Promise<void> {
  if (food) remember([food])
  await engine.create(E, { ...data, user: me() })
  await refresh()
}

export async function updateEntry(entry: Entry, patch: Partial<EntryInput>): Promise<void> {
  await engine.update(E, entry.id, patch)
  await refresh()
}

export async function removeEntry(entry: Entry): Promise<void> {
  await engine.remove(E, entry.id)
  await refresh()
}

/** Einträge (z. B. eine Mahlzeit von gestern) auf einen Tag kopieren. */
export async function copyEntries(list: Entry[], date: string, meal?: Meal): Promise<void> {
  for (const data of copyTo(list, date, meal)) await engine.create(E, { ...data, user: me() })
  await refresh()
}

export function isFavorite(foodId: string): boolean {
  return diary.favorites.some((f) => f.food === foodId)
}

export async function toggleFavorite(food: Food): Promise<void> {
  const found = diary.favorites.filter((f) => f.food === food.id)
  if (found.length) for (const f of found) await engine.remove(FAV, f.id)
  else {
    remember([food])
    await engine.create(FAV, { user: me(), food: food.id })
  }
  await refresh()
}

export function favoriteFoods(): Food[] {
  return diary.favorites
    .map((f) => foodById(f.food))
    .filter((f): f is Food => !!f)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export function recentFoods(limit = 8): Food[] {
  return recentFoodIds(diary.entries, limit * 2)
    .map(foodById)
    .filter((f): f is Food => !!f)
    .slice(0, limit)
}

/** Nach dem Abgleich den lokalen Stand neu lesen. */
export async function afterSync(): Promise<void> {
  await refresh()
}
