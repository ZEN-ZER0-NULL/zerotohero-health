import { describe, expect, it } from 'vitest'
import { lastWeek, monthGrid, reportValue, weightWeek } from '../../src/lib/report'

const pts = (...l: [string, number][]) => l.map(([date, value]) => ({ date, value }))

describe('Wochenbericht', () => {
  // Woche Mo 2026-12-07 bis So 2026-12-13
  const kcal = pts(['2026-12-06', 2500], ['2026-12-07', 1800], ['2026-12-08', 2000], ['2026-12-13', 2200], ['2026-12-14', 1000])
  it('Tage mit Wert, Mittel, Summe; nur Mo–So', () => {
    expect(reportValue({ label: '', key: 'k', agg: 'days' }, kcal, [], '2026-12-07')).toEqual({ value: 3, goal: null })
    expect(reportValue({ label: '', key: 'k', agg: 'avg' }, kcal, [], '2026-12-07')).toEqual({ value: 2000, goal: null })
    expect(reportValue({ label: '', key: 'k', agg: 'sum' }, kcal, [], '2026-12-07')).toEqual({ value: 6000, goal: null })
    expect(reportValue({ label: '', key: 'k', agg: 'avg' }, kcal, [], '2026-11-23')).toEqual({ value: null, goal: null })
  })
  it('Ziel: letzter Wert bis Sonntag', () => {
    const goals = pts(['2026-11-01', 3], ['2026-12-13', 4], ['2026-12-14', 5])
    expect(reportValue({ label: '', key: 'k', agg: 'days', goalKey: 'g' }, kcal, goals, '2026-12-07').goal).toBe(4)
  })
  it('Gewicht: Wochenmittel und Veränderung zur Vorwoche', () => {
    const w = pts(['2026-12-01', 90], ['2026-12-03', 89], ['2026-12-08', 88.6], ['2026-12-10', 88.2])
    expect(weightWeek(w, '2026-12-07')).toEqual({ avg: 88.4, change: -1.1 })
    expect(weightWeek(w, '2026-11-30')).toEqual({ avg: 89.5, change: null })
    expect(weightWeek(w, '2026-12-14')).toEqual({ avg: null, change: null })
  })
  it('Vorwoche', () => {
    expect(lastWeek('2026-12-14')).toBe('2026-12-07')
    expect(lastWeek('2026-12-20')).toBe('2026-12-07')
  })
})

describe('Monatsraster', () => {
  it('Dezember 2026 beginnt am Dienstag, fünf Wochen', () => {
    const g = monthGrid(2026, 12)
    expect(g.length).toBe(5)
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(g[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null])
  })
  it('Februar 2027 beginnt am Montag; März über die Zeitumstellung', () => {
    expect(monthGrid(2027, 2)[0][0]).toBe('2027-02-01')
    expect(monthGrid(2027, 2).length).toBe(4)
    expect(monthGrid(2027, 3).flat().filter(Boolean).length).toBe(31)
  })
})
