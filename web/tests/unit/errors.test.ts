import { describe, it, expect } from 'vitest'
import { authErrorMessage, isOffline } from '../../src/lib/errors'
import { T } from '../../src/lib/texte'

describe('Fehlermeldungen bei der Anmeldung', () => {
  it('erkennt fehlende Verbindung', () => {
    expect(isOffline({ status: 0 })).toBe(true)
    expect(isOffline({ isAbort: true })).toBe(true)
    expect(isOffline({ status: 400 })).toBe(false)
    expect(authErrorMessage({ status: 0 }, 'login')).toBe(T.errOffline)
  })
  it('falsches Passwort beim Anmelden', () => {
    expect(authErrorMessage({ status: 400 }, 'login')).toBe(T.errWrongLogin)
  })
  it('geschlossene Registrierung', () => {
    expect(authErrorMessage({ status: 403 }, 'register')).toBe(T.errSignupClosed)
  })
  it('Feldfehler des Servers wird angezeigt', () => {
    const err = { status: 400, response: { message: 'Failed', data: { email: { message: 'E-Mail ist schon vergeben.' } } } }
    expect(authErrorMessage(err, 'register')).toBe('E-Mail ist schon vergeben.')
  })
  it('sonst eine allgemeine Meldung', () => {
    expect(authErrorMessage({ status: 500 }, 'register')).toBe(T.errUnknown)
  })
})
