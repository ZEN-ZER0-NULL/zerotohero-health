/**
 * Versionsnummer der App nach Semantic Versioning (https://semver.org/lang/de/).
 * Eine Vorabversion trägt ihren Status hinter einem Bindestrich, etwa 1.1.0-alpha.1.
 */
export type Stage = 'alpha' | 'beta' | 'rc'

const PATTERN = /^\d+\.\d+\.\d+(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

/** Status einer Vorabversion (alpha, beta, rc) oder null für eine fertige Version */
export function releaseStage(version: string): Stage | null {
  const m = PATTERN.exec(version)
  if (!m || !m[1]) return null
  const id = m[1].split('.')[0].toLowerCase()
  return id === 'alpha' || id === 'beta' || id === 'rc' ? id : null
}
