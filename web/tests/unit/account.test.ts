import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: string[] = []
const engine = { sync: vi.fn(), clear: vi.fn(async () => void calls.push('clear')) }
const pb = {
  health: { check: vi.fn(async () => void calls.push('health')) },
  send: vi.fn(async (path: string) => void calls.push('send ' + path)),
}
vi.mock('../../src/lib/sync.svelte', () => ({ engine }))
vi.mock('../../src/lib/pb', () => ({ pb }))
vi.mock('../../src/lib/push.svelte', () => ({ removeDevicePush: vi.fn(async () => void calls.push('push')) }))
vi.mock('../../src/lib/userstorage', () => ({ clearUserStorage: vi.fn(() => void calls.push('storage')) }))

const { confirmMatches, exportFileName, resetData } = await import('../../src/lib/account')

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

describe('Alle Daten zurücksetzen', () => {
  beforeEach(() => {
    calls.length = 0
    vi.clearAllMocks()
  })

  it('prüft zuerst den Server, leert dann das Gerät, setzt den Server zurück und lädt neu', async () => {
    const reload = vi.fn(() => void calls.push('reload'))
    await resetData(reload)
    expect(calls).toEqual(['health', 'push', 'clear', 'storage', 'send /api/core/reset', 'reload'])
    expect(pb.send).toHaveBeenCalledWith('/api/core/reset', expect.objectContaining({ method: 'POST' }))
  })

  it('offline: nichts wird gelöscht, kein Neuladen', async () => {
    pb.health.check.mockRejectedValueOnce({ status: 0 })
    const reload = vi.fn()
    await expect(resetData(reload)).rejects.toEqual({ status: 0 })
    expect(calls).toEqual([])
    expect(engine.clear).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})
