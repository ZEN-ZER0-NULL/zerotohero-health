import { describe, expect, it } from 'vitest'
import { latest } from '../../src/lib/metrics'

describe('Kennzahlen', () => {
  it('letzter Wert bis zu einem Tag', () => {
    const pts = [
      { date: '2026-12-01', value: 80 },
      { date: '2026-12-10', value: 79 },
    ]
    expect(latest(pts)).toEqual({ date: '2026-12-10', value: 79 })
    expect(latest(pts, '2026-12-05')).toEqual({ date: '2026-12-01', value: 80 })
    expect(latest(pts, '2026-11-30')).toBeNull()
    expect(latest([])).toBeNull()
  })
})
