// Profil in der App: lesen und schreiben über die Offline-Warteschlange (Regel 5).
// Die ID des Profils ist die ID der Person, so entsteht auch offline auf zwei Geräten nur eins.
import { engine } from './sync.svelte'
import { auth } from './auth.svelte'
import { profileFor, type ModuleProfile, type Profile } from './profile'

const C = 'core_profiles'

/** loaded: lokaler Stand gelesen und, wenn möglich, mit dem Server abgeglichen */
export const profile = $state({ current: null as Profile | null, loaded: false, redo: false, owner: '' })

async function refreshLocal() {
  const me = auth.user?.id
  const rows = (await engine.list(C)) as unknown as Profile[]
  profile.current = rows.find((r) => r.user === me) ?? null
}

export async function loadProfile(): Promise<void> {
  const me = auth.user?.id ?? ''
  if (profile.owner !== me) {
    profile.loaded = false
    profile.redo = false
    profile.owner = me
  }
  await refreshLocal()
  if (!profile.current) {
    try {
      await engine.pull(C, undefined, () => true)
    } catch {
      // offline: Einrichtung geht auch ohne Netz
    }
    await refreshLocal()
  } else {
    void engine.pull(C, undefined, () => true).then(refreshLocal, () => {})
  }
  profile.loaded = true
}

/** Profil ändern oder beim ersten Mal anlegen. */
export async function saveProfile(patch: Partial<Omit<Profile, 'id' | 'user'>>): Promise<void> {
  const me = auth.user!.id
  if (profile.current) await engine.update(C, profile.current.id, patch)
  else await engine.create(C, { id: me, user: me, modules: [], safety: {}, ...patch })
  await refreshLocal()
}

export async function afterSync(): Promise<void> {
  await refreshLocal()
}

/** Die Lese-Funktion des Kerns für Module (Entscheidung 12). */
export function getProfile(module: string): ModuleProfile | null {
  return profileFor(profile.current, module)
}
