import { describe, it, expect } from 'vitest'
import { backupIsOld, formatBackupTime, type BackupStatus } from '../../src/lib/backups'

const s = (time: string | null): BackupStatus => ({ cron: '0 3 * * *', keep: 7, s3: false, count: time ? 1 : 0, last: time ? { name: 'x.zip', time, size: 1 } : null })

describe('Datensicherung', () => {
  const now = Date.parse('2026-12-14T12:00:00Z')
  it('warnt erst nach zwei Tagen ohne Backup', () => {
    expect(backupIsOld(s('2026-12-14T03:00:00Z'), now)).toBe(false)
    expect(backupIsOld(s('2026-12-12T13:00:00Z'), now)).toBe(false)
    expect(backupIsOld(s('2026-12-12T03:00:00Z'), now)).toBe(true)
    expect(backupIsOld(s(null), now)).toBe(false)
  })
  it('zeigt 03:00 UTC in deutscher Ortszeit, Winter und Sommer', () => {
    expect(formatBackupTime('2026-12-14T03:00:00Z', 'Europe/Berlin')).toBe('14.12.2026, 04:00')
    expect(formatBackupTime('2026-07-14T03:00:00Z', 'Europe/Berlin')).toBe('14.07.2026, 05:00')
  })
})
