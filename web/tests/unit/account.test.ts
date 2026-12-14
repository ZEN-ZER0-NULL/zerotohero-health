import { describe, it, expect, vi } from 'vitest'

vi.mock('../../src/lib/sync.svelte', () => ({ engine: { sync: vi.fn(), clear: vi.fn() } }))
vi.mock('../../src/lib/pb', () => ({ pb: {} }))

const { confirmMatches, exportFileName } = await import('../../src/lib/account')

describe('Export und Löschen', () => {
  it('Dateiname mit lokalem Datum', () => {
    expect(exportFileName('2026-12-14')).toBe('zerotohero-health-export-2026-12-14.json')
  })
  it('Löschen nur mit der eigenen E-Mail', () => {
    expect(confirmMatches(' Anna@Example.test ', 'anna@example.test')).toBe(true)
    expect(confirmMatches('anna@example', 'anna@example.test')).toBe(false)
    expect(confirmMatches('', '')).toBe(false)
  })
})
