import { describe, expect, it } from 'vitest'
import { weekStrip } from '../../src/lib/woche'

describe('Wochenleiste', () => {
  it('beginnt am Montag der laufenden Woche', () => {
    const w = weekStrip('2026-12-17', new Set()) // Donnerstag
    expect(w.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(w.map((d) => d.label)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
  })
  it('markiert getrackte Tage, heute und kommende Tage', () => {
    const w = weekStrip('2026-12-17', new Set(['2026-12-14', '2026-12-17', '2026-12-10']))
    expect(w.filter((d) => d.done).map((d) => d.label)).toEqual(['Mo', 'Do'])
    expect(w.find((d) => d.today)?.label).toBe('Do')
    expect(w.filter((d) => d.future).map((d) => d.label)).toEqual(['Fr', 'Sa', 'So'])
  })
  it('Sonntag gehört zur Woche ab Montag davor', () => {
    expect(weekStrip('2026-12-20', new Set())[0].date).toBe('2026-12-14')
  })
})
