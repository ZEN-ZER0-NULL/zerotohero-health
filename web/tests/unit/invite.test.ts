import { describe, it, expect } from 'vitest'
import { inviteFromHash, inviteLink, inviteState, type Invite } from '../../src/lib/invite'
import { authErrorMessage } from '../../src/lib/errors'
import { T } from '../../src/lib/texte'

describe('Einladungslinks', () => {
  it('baut den Link mit dem Code im Fragment', () => {
    expect(inviteLink('https://zth.example/', 'abc123')).toBe('https://zth.example/#einladung=abc123')
  })
  it('liest den Code aus dem Fragment', () => {
    expect(inviteFromHash('#einladung=abc123')).toBe('abc123')
    expect(inviteFromHash(new URL(inviteLink('https://x.test', 'Zz9')).hash)).toBe('Zz9')
  })
  it('ignoriert fehlende oder unsaubere Codes', () => {
    expect(inviteFromHash('')).toBe('')
    expect(inviteFromHash('#anderes=1')).toBe('')
    expect(inviteFromHash('#einladung=a"b')).toBe('')
  })
})

describe('Zustand einer Einladung', () => {
  const now = Date.parse('2026-12-14T12:00:00Z')
  const base: Invite = { id: 'i', code: 'c', note: '', expires: '2026-12-20 12:00:00.000Z', revoked: false, used_by: '' }
  it('offen, benutzt, widerrufen, abgelaufen', () => {
    expect(inviteState(base, now)).toBe('open')
    expect(inviteState({ ...base, used_by: 'u1' }, now)).toBe('used')
    expect(inviteState({ ...base, revoked: true }, now)).toBe('revoked')
    expect(inviteState({ ...base, expires: '2026-12-14 11:59:59.000Z' }, now)).toBe('expired')
  })
})

describe('Fehler beim Registrieren', () => {
  it('unterscheidet geschlossene Registrierung und ungültige Einladung', () => {
    expect(authErrorMessage({ status: 403 }, 'register')).toBe(T.errSignupClosed)
    expect(authErrorMessage({ status: 403 }, 'register', 'abc')).toBe(T.errInviteInvalid)
  })
})
