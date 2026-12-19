import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { releaseStage } from '../../src/lib/version'
import { T } from '../../src/lib/texte'

describe('releaseStage', () => {
  it('erkennt den Status einer Vorabversion', () => {
    expect(releaseStage('1.1.0-alpha.1')).toBe('alpha')
    expect(releaseStage('1.1.0-alpha')).toBe('alpha')
    expect(releaseStage('2.0.0-beta.3')).toBe('beta')
    expect(releaseStage('2.0.0-RC.1')).toBe('rc')
  })
  it('gibt null für fertige oder unbekannte Versionen', () => {
    expect(releaseStage('1.0.0')).toBeNull()
    expect(releaseStage('1.0.0+build.5')).toBeNull()
    expect(releaseStage('1.0.0-nightly')).toBeNull()
    expect(releaseStage('0.0.2.5')).toBeNull()
  })
})

describe('Versionsanzeige', () => {
  it('zeigt den Alpha-Status hinter der Nummer', () => {
    expect(T.appVersion('1.1.0-alpha.1')).toBe('Zero to Hero Health 1.1.0-alpha.1 · Alpha')
    expect(T.appVersion('1.0.0')).toBe('Zero to Hero Health 1.0.0')
  })
  it('App und Wurzel tragen dieselbe Versionsnummer', () => {
    const read = (p: string) => JSON.parse(readFileSync(join(import.meta.dirname, p), 'utf8')).version
    const root = read('../../../package.json')
    expect(read('../../package.json')).toBe(root)
    expect(read('../../package-lock.json')).toBe(root)
  })
})
