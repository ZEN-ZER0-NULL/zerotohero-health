// Laufende Stoppuhr in der Ablage pro Person, damit Neuladen oder Sperrbildschirm keine Zeit
// verlieren (Zeit über Zeitstempel, stoppuhr.ts). Eingetragen wird erst beim Speichern (Regel 5).
import { readUserItem, writeUserItem } from '../../web/src/lib/userstorage'
import type { Live } from './stoppuhr'

const KEY = 'bewegung.live'

export function readLive(): Live | null {
  return readUserItem<Live | null>(KEY, null)
}

export function writeLive(l: Live | null): void {
  writeUserItem(KEY, l)
}
