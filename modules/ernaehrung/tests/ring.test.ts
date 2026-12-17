import { describe, expect, it } from 'vitest'
import { ringShare } from '../ring'

describe('Fortschrittsring der Budget-Kachel', () => {
  it('Anteil des Budgets', () => {
    expect(ringShare(900, 1800)).toEqual({ share: 0.5, over: false })
    expect(ringShare(1800, 1800)).toEqual({ share: 1, over: false })
  })
  it('über dem Budget: volle Runde und markiert', () => {
    expect(ringShare(2000, 1800)).toEqual({ share: 1, over: true })
  })
  it('nichts getrackt oder kein Budget: leerer Ring', () => {
    expect(ringShare(0, 1800)).toEqual({ share: 0, over: false })
    expect(ringShare(500, 0)).toEqual({ share: 0, over: false })
    expect(ringShare(-5, 1800)).toEqual({ share: 0, over: false })
  })
})
