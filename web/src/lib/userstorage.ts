// Kleine Ablage pro Person im Browser (localStorage), z. B. für zwischengespeicherte Lebensmittel.
// Alle Schlüssel tragen das Präfix „zth-user:“; Abmelden und Konto löschen entfernen sie (wie die Warteschlange).

const PREFIX = 'zth-user:'

export function readUserItem<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeUserItem(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Speicher voll oder gesperrt: die Ablage ist nur eine Hilfe
  }
}

/** Alle Einträge der Person entfernen. */
export function clearUserStorage(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k)
  } catch {
    // kein localStorage verfügbar
  }
}
