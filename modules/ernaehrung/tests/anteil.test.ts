import { describe, expect, it } from 'vitest'
import { budgetShare } from '../anteil'

describe('Balken der Budget-Kachel', () => {
  it('Anteil des Budgets', () => {
    expect(budgetShare(900, 1800)).toEqual({ share: 0.5, over: false })
    expect(budgetShare(1800, 1800)).toEqual({ share: 1, over: false })
  })
  it('über dem Budget: voller Balken und markiert', () => {
    expect(budgetShare(2000, 1800)).toEqual({ share: 1, over: true })
  })
  it('nichts getrackt oder kein Budget: leerer Balken', () => {
    expect(budgetShare(0, 1800)).toEqual({ share: 0, over: false })
    expect(budgetShare(500, 0)).toEqual({ share: 0, over: false })
    expect(budgetShare(-5, 1800)).toEqual({ share: 0, over: false })
  })
})
