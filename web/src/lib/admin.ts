// Verwaltung in der App, nur für die Rolle admin: Registrierung, Einladungen, Konten.
// Diese Aktionen laufen direkt gegen den Server, nicht über die Warteschlange:
// Sie betreffen die Instanz, nicht die eigenen Einträge, und brauchen eine sofortige Antwort.
import { pb } from './pb'
import type { Invite } from './invite'
import type { Role } from './auth.svelte'

type Setting = { id: string; key: string; value: unknown }
export type Account = { id: string; email: string; role: Role; created: string }

/** Öffentlich: Ist die Registrierung offen? null, wenn der Server nicht erreichbar ist. */
export async function signupOpen(): Promise<boolean | null> {
  try {
    const r = await pb.send<{ open: boolean }>('/api/core/signup', { method: 'GET' })
    return r.open === true
  } catch {
    return null
  }
}

/** Öffentlich: Ist der Einladungscode noch gültig? null, wenn der Server nicht erreichbar ist. */
export async function inviteValid(code: string): Promise<boolean | null> {
  try {
    const r = await pb.send<{ valid: boolean }>(`/api/core/invite/${encodeURIComponent(code)}`, { method: 'GET' })
    return r.valid === true
  } catch {
    return null
  }
}

async function signupSetting(): Promise<Setting> {
  return pb.collection('core_settings').getFirstListItem<Setting>('key = "open_signup"')
}

export async function setSignupOpen(open: boolean): Promise<void> {
  const s = await signupSetting()
  await pb.collection('core_settings').update(s.id, { value: open })
}

export async function listInvites(): Promise<Invite[]> {
  return pb.collection('core_invites').getFullList<Invite>({ sort: '-created' })
}

export async function createInvite(note: string): Promise<Invite> {
  return pb.collection('core_invites').create<Invite>({ note: note.trim() })
}

export async function revokeInvite(id: string): Promise<void> {
  await pb.collection('core_invites').update(id, { revoked: true })
}

export async function listAccounts(): Promise<Account[]> {
  const rows = await pb.send<Account[]>('/api/core/accounts', { method: 'GET' })
  return rows.map((r) => ({ ...r, role: r.role === 'admin' ? 'admin' : 'user' }))
}

export async function setRole(id: string, role: Role): Promise<void> {
  await pb.collection('users').update(id, { role })
  if (id === pb.authStore.record?.id) await pb.collection('users').authRefresh()
}

export type Operator = { name: string; contact: string }

/** Betreiber für die Seite „Datenschutz“; null, wenn der Server nicht erreichbar ist. */
export async function getOperator(): Promise<Operator | null> {
  try {
    return await pb.send<Operator>('/api/core/operator', { method: 'GET' })
  } catch {
    return null
  }
}

export async function setOperator(op: Operator): Promise<void> {
  const s = await pb.collection('core_settings').getFirstListItem<Setting>('key = "operator"')
  await pb.collection('core_settings').update(s.id, { value: { name: op.name.trim(), contact: op.contact.trim() } })
}
