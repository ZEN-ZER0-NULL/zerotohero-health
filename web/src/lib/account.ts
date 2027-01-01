// Eigene Daten exportieren, zurücksetzen und Konto löschen (Entscheidungen 16 und 51).
import { pb } from './pb'
import { clearUserStorage } from './userstorage'
import { engine } from './sync.svelte'
import { removeDevicePush } from './push.svelte'
import { localDate } from './dates'

export function exportFileName(date = localDate()): string {
  return `zerotohero-health-export-${date}.json`
}

/** Holt alle eigenen Daten vom Server. Wartende Änderungen werden vorher abgeglichen. */
export async function fetchExport(): Promise<unknown> {
  await engine.sync()
  return pb.send('/api/core/export', { method: 'GET' })
}

/** Export als Datei herunterladen. */
export async function downloadExport(): Promise<void> {
  const data = await fetchExport()
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = exportFileName()
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Bestätigung: die eigene E-Mail, ohne Rücksicht auf Groß- und Kleinschreibung und Leerzeichen. */
export function confirmMatches(input: string, email: string): boolean {
  return input.trim().toLowerCase() === email.trim().toLowerCase() && email.trim() !== ''
}

/** Konto auf dem Server löschen; alle Daten folgen über cascadeDelete. Danach lokal aufräumen. */
export async function deleteAccount(id: string): Promise<void> {
  await pb.collection('users').delete(id)
  await engine.clear()
  clearUserStorage()
  pb.authStore.clear()
}

/**
 * Alle Daten zurücksetzen, Konto behalten (Entscheidung 51). Reihenfolge:
 * 1. Server erreichbar? Sonst Abbruch, nichts ist verändert.
 * 2. Push-Abo des Geräts kündigen, Warteschlange und lokale Daten leeren. Wartende Änderungen
 *    fallen weg, damit sie nach dem Zurücksetzen nicht wieder beim Server ankommen.
 * 3. Auf dem Server alle Zeilen der Person löschen.
 * 4. App neu laden: Die Anmeldung bleibt, ohne Profil beginnt die Einrichtung.
 */
export async function resetData(reload: () => void = () => window.location.reload()): Promise<void> {
  await pb.health.check({ requestKey: null })
  await removeDevicePush()
  await engine.clear()
  clearUserStorage()
  await pb.send('/api/core/reset', { method: 'POST', requestKey: null })
  reload()
}
