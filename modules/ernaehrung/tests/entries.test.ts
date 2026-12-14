import { describe, expect, it } from 'vitest'
import { byMeal, copyTo, entryFromFood, forDay, quickEntry, recentFoodIds, totals, type Entry } from '../entries'
import type { Food } from '../foods'

const food: Food = {
  id: 'f1', user: '', name: 'Haferflocken', brand: 'Marke', barcode: '', source: 'off', unit: 'g', serving_g: 40, serving_label: '',
  kcal: 372, protein: 13.5, fat: 7, carbs: 58.7, sugar: 0.7, fiber: 10, salt: 0.02,
}
const e = (over: Partial<Entry>): Entry => ({ id: 'x', user: 'u', food: '', name: 'n', date: '2026-12-14', meal: 'lunch', amount: 0, unit: '', kcal: 0, protein: 0, fat: 0, carbs: 0, sugar: 0, fiber: 0, salt: 0, ...over })

describe('Einträge', () => {
  it('rechnet Nährwerte aus Menge und Werten je 100 g', () => {
    const r = entryFromFood(food, 50, 'breakfast', '2026-12-14')
    expect(r).toMatchObject({ food: 'f1', name: 'Haferflocken (Marke)', amount: 50, unit: 'g', kcal: 186, protein: 6.8, carbs: 29.4, salt: 0 })
  })

  it('Schnelleintrag nur mit kcal', () => {
    expect(quickEntry(' Kuchen ', 349.6, 'snack', '2026-12-14')).toMatchObject({ food: '', name: 'Kuchen', kcal: 350, protein: 0, amount: 0 })
  })

  it('summiert einen Tag und gruppiert nach Mahlzeit', () => {
    const list = [e({ kcal: 100.4, protein: 1.04 }), e({ kcal: 200.4, protein: 2.04, meal: 'dinner' }), e({ kcal: 999, date: '2026-12-13' })]
    const day = forDay(list, '2026-12-14')
    expect(totals(day)).toMatchObject({ kcal: 301, protein: 3.1 })
    const m = byMeal(day)
    expect(m.lunch).toHaveLength(1)
    expect(m.dinner).toHaveLength(1)
    expect(m.breakfast).toHaveLength(0)
  })

  it('kopiert Einträge auf einen anderen Tag ohne ID', () => {
    const [c] = copyTo([e({ id: 'abc', kcal: 50, name: 'Apfel', food: 'f2', amount: 100, unit: 'g' })], '2026-12-15')
    expect(c).not.toHaveProperty('id')
    expect(c).toMatchObject({ date: '2026-12-15', meal: 'lunch', kcal: 50, food: 'f2', amount: 100 })
    expect(copyTo([e({})], '2026-12-15', 'snack')[0].meal).toBe('snack')
  })

  it('zuletzt gegessene Lebensmittel ohne Doppelte, Schnelleinträge ausgenommen', () => {
    const list = [e({ food: 'a', date: '2026-12-12' }), e({ food: 'b', date: '2026-12-14', changed: 1 }), e({ food: 'c', date: '2026-12-14', changed: 2 }), e({ food: 'a', date: '2026-12-13' }), e({ food: '' })]
    expect(recentFoodIds(list)).toEqual(['c', 'b', 'a'])
    expect(recentFoodIds(list, 2)).toEqual(['c', 'b'])
  })
})
