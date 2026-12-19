import { describe, expect, it } from 'vitest'
import type { Food } from '../foods'
import { entryFromFood, copyTo, quickEntry, type Entry } from '../entries'
import { cookStreak, cookedDays, isRecipe, itemFromFood, nextPraise, rawWeight, recipeAllergens, recipePer100, recipeTotals, recipeVeg, type Recipe } from '../recipe'

const food = (over: Partial<Food>): Food => ({
  id: 'f', user: '', name: 'X', brand: '', barcode: '', source: 'bls', unit: 'g', serving_g: 0, serving_label: '',
  kcal: 0, protein: 0, fat: 0, carbs: 0, sugar: 0, fiber: 0, salt: 0, ...over,
})

// Linsensuppe: 200 g Linsen (trocken), 1000 ml Wasser, 100 g Zwiebel; nach dem Kochen 1100 g
const linsen = food({ id: 'l', name: 'Linsen, trocken', kcal: 330, protein: 24, carbs: 49, fiber: 17, fat: 1.5, veg: 'vegan', allergens: [] })
const wasser = food({ id: 'w', name: 'Wasser', unit: 'ml', veg: 'vegan', allergens: [] })
const zwiebel = food({ id: 'z', name: 'Zwiebel', kcal: 28, carbs: 5, fiber: 1.8, protein: 1.2, veg: 'vegan', allergens: ['celery'] })
const items = [itemFromFood(linsen, 200), itemFromFood(wasser, 1000), itemFromFood(zwiebel, 100)]

describe('Rezept: Nährwerte aus rohen Zutaten und Endgewicht', () => {
  it('summiert die Zutaten', () => {
    expect(rawWeight(items)).toBe(1300)
    expect(recipeTotals(items)).toMatchObject({ kcal: 688, protein: 49.2, carbs: 103, fiber: 35.8, fat: 3 })
  })

  it('rechnet je 100 g des fertigen Gerichts', () => {
    const r: Recipe = { items, cooked_g: 1100 }
    const per100 = recipePer100(r)
    // 688 kcal / 1100 g × 100
    expect(per100.kcal).toBe(62.5)
    expect(per100.protein).toBe(4.47)
    // Eine Portion von 350 g trägt 350/1100 des Gerichts
    const entry = entryFromFood(food({ ...per100, id: 'r', user: 'u', source: 'custom', recipe: r }), 350, 'lunch', '2026-12-19')
    expect(entry.kcal).toBe(219)
    expect(entry.homemade).toBe(true)
  })

  it('ohne Endgewicht rechnet es mit dem Rohgewicht', () => {
    expect(recipePer100({ items, cooked_g: 0 }).kcal).toBe(52.9)
    expect(recipePer100({ items: [], cooked_g: 0 }).kcal).toBe(0)
  })

  it('Ernährungsform und Allergene ergeben sich aus den Zutaten', () => {
    expect(recipeVeg(items)).toBe('vegan')
    expect(recipeVeg([...items, { veg: 'vegetarian' }])).toBe('vegetarian')
    expect(recipeVeg([...items, { veg: 'no' }, { veg: 'vegetarian' }])).toBe('no')
    expect(recipeVeg([...items, { veg: '' }])).toBe('')
    expect(recipeAllergens(items)).toEqual(['celery'])
    expect(recipeAllergens([...items, { allergens: null }])).toBeNull()
  })

  it('erkennt Rezepte', () => {
    expect(isRecipe(food({}))).toBe(false)
    expect(isRecipe(food({ recipe: { items, cooked_g: 0 } }))).toBe(true)
  })
})

describe('Lob für Selbstgekochtes', () => {
  const e = (date: string, homemade: boolean) => ({ date, homemade }) as Pick<Entry, 'date' | 'homemade'>

  it('Einträge tragen die Markierung weiter, Schnelleinträge nicht', () => {
    expect(quickEntry('Pizza', 800, 'dinner', '2026-12-19').homemade).toBe(false)
    expect(entryFromFood(linsen, 50, 'lunch', '2026-12-19').homemade).toBe(false)
    const base = { id: 'x', user: 'u', food: 'r', name: 'Suppe', date: '2026-12-18', meal: 'lunch', amount: 300, unit: 'g', kcal: 1, protein: 0, fat: 0, carbs: 0, sugar: 0, fiber: 0, salt: 0 } as Entry
    expect(copyTo([{ ...base, homemade: true }], '2026-12-19')[0].homemade).toBe(true)
  })

  it('zählt Tage in Folge mit Selbstgekochtem; heute bricht nichts', () => {
    const days = cookedDays([e('2026-12-16', true), e('2026-12-17', true), e('2026-12-18', true), e('2026-12-18', false), e('2026-12-15', false)])
    expect(cookStreak(days, '2026-12-19')).toBe(3)
    expect(cookStreak(new Set([...days, '2026-12-19']), '2026-12-19')).toBe(4)
    expect(cookStreak(days, '2026-12-20')).toBe(0)
    expect(cookStreak(new Set(), '2026-12-19')).toBe(0)
  })

  it('wiederholt den Lob-Satz nie direkt', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) expect(nextPraise(5, 2, () => r)).not.toBe(2)
    expect(nextPraise(5, -1, () => 0)).toBe(0)
    expect(nextPraise(1, 0, () => 0.5)).toBe(0)
  })
})
