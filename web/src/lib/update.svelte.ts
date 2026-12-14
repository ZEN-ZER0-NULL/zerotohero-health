// Service Worker registrieren und auf neue Versionen hinweisen (wie bei ANXIETY.OS:
// keine automatische Aktivierung, damit niemand mitten in einer Eingabe neu geladen wird).
export const update = $state({
  available: false,
  apply() {
    waiting?.postMessage('skipWaiting')
  },
})

let waiting: ServiceWorker | null = null

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const check = (w: ServiceWorker | null) => {
      if (w && navigator.serviceWorker.controller) {
        waiting = w
        update.available = true
      }
    }
    check(reg.waiting)
    reg.addEventListener('updatefound', () => {
      const w = reg.installing
      w?.addEventListener('statechange', () => w.state === 'installed' && check(w))
    })
  })
  // Beim allerersten Installieren übernimmt der Service Worker die Seite ohne Neuladen.
  // Neu laden nur, wenn eine bestätigte neue Version die alte ablöst.
  const hadController = !!navigator.serviceWorker.controller
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) {
      reloaded = true
      window.location.reload()
    }
  })
}
