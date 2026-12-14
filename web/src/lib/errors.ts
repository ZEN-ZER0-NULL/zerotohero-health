import { T } from './texte'

type ApiError = {
  status?: number
  isAbort?: boolean
  response?: { message?: string; data?: Record<string, { message?: string }> }
}

/** Netzwerkfehler (Server nicht erreichbar) von echten API-Fehlern unterscheiden. */
export function isOffline(err: unknown): boolean {
  const e = err as ApiError | null
  return !e || e.status === 0 || e.isAbort === true
}

/** Verständliche Meldung für Fehler beim Anmelden oder Registrieren. */
export function authErrorMessage(err: unknown, mode: 'login' | 'register', invite = ''): string {
  if (isOffline(err)) return T.errOffline
  const e = err as ApiError
  if (mode === 'login' && e.status === 400) return T.errWrongLogin
  if (mode === 'register' && e.status === 403) return invite ? T.errInviteInvalid : T.errSignupClosed
  const field = e.response?.data && Object.values(e.response.data)[0]?.message
  return field || e.response?.message || T.errUnknown
}

/** Allgemeine Meldung für Fehler der API. */
export function errorMessage(err: unknown): string {
  if (isOffline(err)) return T.errOffline
  const e = err as ApiError
  if (e.status === 403) return T.errForbidden
  const field = e.response?.data && Object.values(e.response.data)[0]?.message
  return field || e.response?.message || T.errUnknown
}
