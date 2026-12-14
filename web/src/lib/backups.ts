// Stand der Datensicherung für Admins.
export type BackupStatus = {
  cron: string
  keep: number
  s3: boolean
  count: number
  last: { name: string; time: string; size: number } | null
}

const DAY = 86_400_000

/** Warnen, wenn das letzte Backup älter als zwei Tage ist (eine Nacht darf ausfallen). */
export function backupIsOld(s: BackupStatus, now = Date.now()): boolean {
  return !!s.last && now - Date.parse(s.last.time) > 2 * DAY
}

/** Zeitpunkt in Ortszeit, z. B. „14.12.2026, 04:00“. */
export function formatBackupTime(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone })
}
