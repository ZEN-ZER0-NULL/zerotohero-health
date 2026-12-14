// Navigation zwischen Kern und Modulen: Der Kalender öffnet die Seite eines Moduls an einem Tag.
// Die Seite des Moduls holt den Tag einmal mit takeFocusDate() ab.
export const nav = $state({ request: '' as string, focusDate: '' as string })

/** Seite eines Moduls öffnen, optional an einem bestimmten Tag. */
export function openModule(module: string, date = ''): void {
  nav.focusDate = date
  nav.request = 'mod:' + module
}

/** Tag, den der Kern für die Seite vorgesehen hat, einmalig; sonst leer. */
export function takeFocusDate(): string {
  const d = nav.focusDate
  nav.focusDate = ''
  return d
}
