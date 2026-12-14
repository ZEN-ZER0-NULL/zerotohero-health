// Einladungslinks: https://instanz/#einladung=CODE (Entscheidung 11).
// Der Code steht im Fragment, damit er nicht in Server-Logs landet.

const KEY = 'einladung'

export function inviteLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/#${KEY}=${encodeURIComponent(code)}`
}

/** Code aus dem Fragment lesen ("#einladung=abc"). Leer, wenn keiner da ist. */
export function inviteFromHash(hash: string): string {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const code = (params.get(KEY) ?? '').trim()
  return /^[A-Za-z0-9]{1,64}$/.test(code) ? code : ''
}

export type Invite = { id: string; code: string; note: string; expires: string; revoked: boolean; used_by: string }
export type InviteState = 'open' | 'used' | 'revoked' | 'expired'

export function inviteState(inv: Invite, now = Date.now()): InviteState {
  if (inv.used_by) return 'used'
  if (inv.revoked) return 'revoked'
  if (new Date(inv.expires.replace(' ', 'T')).getTime() <= now) return 'expired'
  return 'open'
}
