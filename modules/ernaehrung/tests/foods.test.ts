import { describe, it, expect } from 'vitest'
import { fit, isValidBarcode, parseNumber, rankResults, scale, searchFilter, type Food } from '../foods'

const food = (over: Partial<Food>): Food => ({
  id: 'x', user: '', name: 'Haferflocken', brand: '', barcode: '', source: 'usda', unit: 'g', serving_g: 0, serving_label: '',
  kcal: 370, protein: 13, fat: 7, carbs: 59, sugar: 1, fiber: 10, salt: 0, ...over,
})

describe('Nährwerte', () => {
  it('rechnet auf die Menge um', () => {
    expect(scale({ kcal: 370, protein: 13.5, fat: 7, carbs: 59, sugar: 1, fiber: 10, salt: 0.02 }, 40)).toEqual({ kcal: 148, protein: 5.4, fat: 2.8, carbs: 23.6, sugar: 0.4, fiber: 4, salt: 0 })
  })
  it('liest Zahlen mit Komma', () => {
    expect(parseNumber('3,5')).toBe(3.5)
    expect(parseNumber('x')).toBeNaN()
  })
  it('prüft Barcodes', () => {
    expect(isValidBarcode('4000000000001')).toBe(true)
    expect(isValidBarcode('1234567')).toBe(false)
    expect(isValidBarcode('12345678a')).toBe(false)
  })
})

describe('Suche', () => {
  it('baut einen Filter je Wort und entschärft Anführungszeichen', () => {
    expect(searchFilter('  Hafer  Milch ')).toBe('(name ~ "Hafer" || brand ~ "Hafer") && (name ~ "Milch" || brand ~ "Milch")')
    expect(searchFilter('a" || user != "')).toBe('(name ~ "a" || brand ~ "a") && (name ~ "||" || brand ~ "||") && (name ~ "user" || brand ~ "user") && (name ~ "!=" || brand ~ "!=")')
    expect(searchFilter('   ')).toBe('')
  })
  it('eigene zuerst, eigene Fassung verdeckt das Original', () => {
    const cat = food({ id: 'c1', name: 'Apfel, roh' })
    const other = food({ id: 'c2', name: 'Apfelmus' })
    const mine = food({ id: 'm1', user: 'u', source: 'custom', name: 'Apfel, roh', based_on: 'c1' })
    expect(rankResults('apfel', [other, cat, mine]).map((f) => f.id)).toEqual(['m1', 'c2'])
  })
})

describe('Ernährungsform und Unverträglichkeiten', () => {
  it('meldet Konflikte und fehlende Angaben', () => {
    expect(fit(food({ veg: 'no' }), 'vegetarian', [])).toEqual({ conflicts: ['nicht vegetarisch'], unknown: false })
    expect(fit(food({ allergens: ['gluten'] }), 'mixed', ['gluten'])).toEqual({ conflicts: ['Gluten'], unknown: false })
    expect(fit(food({ allergens: null }), 'mixed', ['gluten'])).toEqual({ conflicts: [], unknown: true })
    expect(fit(food({ name: 'Salat mit Koriander' }), '', ['Koriander'])).toEqual({ conflicts: ['Koriander'], unknown: false })
    expect(fit(food({ veg: 'vegan' }), 'vegan', [])).toEqual({ conflicts: [], unknown: false })
  })
})
