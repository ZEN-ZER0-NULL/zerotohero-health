// Web Push auf diesem Gerät (Entscheidung 39): Erlaubnis, Abo beim eigenen Server, Abmelden.
// Das Abo braucht Netz; die Einstellungen der Erinnerungen laufen über die Warteschlange (reminders.svelte.ts).
import { pb } from './pb'

/** ok: kann Push empfangen; unsupported: Browser kann es nicht (z. B. iPhone ohne Home-Bildschirm); denied: blockiert */
export type PushSupport = 'ok' | 'unsupported' | 'denied'

export const push = $state({ subscribed: false, checked: false })

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return Notification.permission === 'denied' ? 'denied' : 'ok'
}

/** Base64url → Bytes (öffentlicher VAPID-Schlüssel) */
export function fromB64u(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  const out = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i)
  return out
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (pushSupport() === 'unsupported') return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

/** Ist dieses Gerät beim Server für Push angemeldet? */
export async function checkPush(userId: string): Promise<void> {
  try {
    const sub = await (await registration())?.pushManager.getSubscription()
    if (!sub || Notification.permission !== 'granted') {
      push.subscribed = false
      return
    }
    const rows = await pb.collection('core_push').getList(1, 1, { filter: pb.filter('user = {:u} && endpoint = {:e}', { u: userId, e: sub.endpoint }) })
    push.subscribed = rows.items.length > 0
  } catch {
    push.subscribed = false
  } finally {
    push.checked = true
  }
}

/**
 * Erlaubnis holen und das Gerät beim Server anmelden. Gibt false zurück, wenn der Browser es
 * nicht kann oder die Person ablehnt. Wirft bei Netzfehlern.
 */
export async function enablePush(userId: string): Promise<boolean> {
  if (pushSupport() !== 'ok') return false
  if ((await Notification.requestPermission()) !== 'granted') return false
  const reg = (await registration()) ?? (await navigator.serviceWorker.ready)
  const { key } = await pb.send<{ key: string }>('/api/core/push/key', {})
  const serverKey = fromB64u(key)
  let sub = await reg.pushManager.getSubscription()
  // Abo zu einem alten Schlüssel (Instanz neu aufgesetzt): neu abonnieren
  if (sub && !sameKey(sub.options.applicationServerKey, serverKey)) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey })
  await pb.collection('core_push').create({ user: userId, endpoint: sub.endpoint })
  push.subscribed = true
  return true
}

/** Beim Abmelden: Abo dieses Geräts beim Server löschen und beim Browser kündigen. Fehler (offline) ignorieren. */
export async function removeDevicePush(): Promise<void> {
  try {
    const sub = await (await registration())?.pushManager.getSubscription()
    if (!sub) return
    try {
      const rows = await pb.collection('core_push').getList(1, 1, { filter: pb.filter('endpoint = {:e}', { e: sub.endpoint }) })
      for (const r of rows.items) await pb.collection('core_push').delete(r.id)
    } catch {
      // offline: der Server räumt das Abo spätestens weg, wenn der Push-Dienst es ablehnt
    }
    await sub.unsubscribe()
  } catch {
    // Browser ohne Push
  } finally {
    push.subscribed = false
  }
}
