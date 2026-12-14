// Anmeldung und Sitzung. Offline zuerst (Regel 5): Ein gespeichertes Login gilt auch ohne Netz;
// abgeglichen wird, sobald der Server erreichbar ist.
import { removeDevicePush } from './push.svelte'
import { pb } from './pb'
import { clearUserStorage } from './userstorage'
import { isOffline } from './errors'
import { T } from './texte'
import { engine, syncState } from './sync.svelte'

export type Role = 'user' | 'admin'
export type User = { id: string; email: string; name?: string; role: Role }

export const auth = $state({
  user: null as User | null,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  notice: '',
})

function fromStore(): User | null {
  const r = pb.authStore.record
  if (!r || r.collectionName !== 'users') return null
  return { id: r.id, email: String(r.email ?? ''), name: r.name ? String(r.name) : undefined, role: r.role === 'admin' ? 'admin' : 'user' }
}

/** Sitzung prüfen und auffrischen, wenn der Server erreichbar ist. */
export async function refresh(): Promise<void> {
  if (!pb.authStore.token) return
  try {
    await pb.collection('users').authRefresh()
    auth.online = true
  } catch (err) {
    if (isOffline(err)) {
      auth.online = false
      return
    }
    pb.authStore.clear()
    auth.notice = T.errSessionExpired
  }
}

export function startAuth(): void {
  auth.user = fromStore()
  pb.authStore.onChange(() => (auth.user = fromStore()))
  window.addEventListener('online', () => {
    auth.online = true
    void refresh()
  })
  window.addEventListener('offline', () => (auth.online = false))
  if (auth.online) void refresh()
}

export async function login(email: string, password: string): Promise<void> {
  await pb.collection('users').authWithPassword(email, password)
  auth.notice = ''
  void engine.sync()
}

export async function register(email: string, password: string, invite = ''): Promise<void> {
  await pb.collection('users').create({ email, password, passwordConfirm: password, ...(invite ? { invite } : {}) })
  await login(email, password)
}

/**
 * Abmelden löscht alle lokalen Daten der Person auf dem Gerät.
 * Warten noch Änderungen, fragt die App vorher nach. Gibt false zurück, wenn abgebrochen.
 */
export async function logout(confirmLoss: (pending: number) => boolean = (n) => window.confirm(T.confirmLogoutPending(n))): Promise<boolean> {
  if (syncState.pending > 0 && !confirmLoss(syncState.pending)) return false
  // Erinnerungen gehören zur Person, nicht zum Gerät
  await removeDevicePush()
  await engine.clear()
  clearUserStorage()
  pb.authStore.clear()
  return true
}
