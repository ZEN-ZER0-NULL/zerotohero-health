import { describe, it, expect } from 'vitest'
import { checkProfile, chosenModules, draftFrom, parseNumber, profileFor, readDraft, type Profile } from '../../src/lib/profile'
import { onboardingSteps, safetyKey, validateModules, RegistryError, type ModuleDescription } from '../../src/lib/registry'
import testmodul from '../fixtures/modules/testmodul/modul'

const base: Profile = {
  id: 'u1',
  user: 'u1',
  birth_year: 1990,
  sex: 'female',
  height_cm: 175,
  activity: 2,
  goal: 'lose',
  target_weight_kg: 0,
  modules: ['testmodul'],
  safety: { 'testmodul.herz': true, 'testmodul.gelenke': false, 'anderes.frage': true },
  onboarded: true,
}

describe('Profil prüfen', () => {
  it('nimmt gültige Angaben an', () => {
    expect(checkProfile(base, 2026)).toEqual({})
  })
  it('Grenzen wie auf dem Server', () => {
    expect(Object.keys(checkProfile({ ...base, birth_year: 1899 }, 2026))).toEqual(['birth_year'])
    expect(Object.keys(checkProfile({ ...base, birth_year: 2027 }, 2026))).toEqual(['birth_year'])
    // Mindestalter 16 nach Geburtsjahr (Entscheidung 20)
    expect(checkProfile({ ...base, birth_year: 2010 }, 2026)).toEqual({})
    expect(Object.keys(checkProfile({ ...base, birth_year: 2011 }, 2026))).toEqual(['birth_year'])
    expect(Object.keys(checkProfile({ ...base, height_cm: 99 }, 2026))).toEqual(['height_cm'])
    expect(Object.keys(checkProfile({ ...base, height_cm: 251 }, 2026))).toEqual(['height_cm'])
    expect(Object.keys(checkProfile({ ...base, activity: 6 }, 2026))).toEqual(['activity'])
    expect(Object.keys(checkProfile({ ...base, sex: '' }, 2026))).toEqual(['sex'])
    expect(Object.keys(checkProfile({ ...base, sex: 'unspecified' as 'female' }, 2026))).toEqual(['sex'])
    expect(Object.keys(checkProfile({ ...base, goal: '' }, 2026))).toEqual(['goal'])
    expect(Object.keys(checkProfile({ ...base, target_weight_kg: 19 }, 2026))).toEqual(['target_weight_kg'])
  })
  it('Zielgewicht ist optional', () => {
    expect(checkProfile({ ...base, target_weight_kg: 0 }, 2026)).toEqual({})
  })
  it('liest Zahlen mit Komma oder Punkt', () => {
    expect(parseNumber('175,5')).toBe(175.5)
    expect(parseNumber('175.5')).toBe(175.5)
    expect(parseNumber('')).toBe(0)
    expect(parseNumber('abc')).toBeNaN()
  })
  it('Formular hin und zurück, Prüfung nur für die Felder eines Schritts', () => {
    const d = draftFrom({ ...base, height_cm: 175.5 })
    expect(d.height_cm).toBe('175,5')
    expect(readDraft(d, undefined, 2026)).toEqual({ value: { birth_year: 1990, sex: 'female', height_cm: 175.5, activity: 2, goal: 'lose', target_weight_kg: 0 }, errors: {} })
    const empty = draftFrom(null)
    expect(Object.keys(readDraft(empty, ['birth_year', 'sex', 'height_cm'], 2026).errors)).toEqual(['birth_year', 'sex', 'height_cm'])
  })
})

describe('Lese-Funktion für Module (Entscheidung 12)', () => {
  it('liefert Grunddaten und nur die eigenen Sicherheitsantworten', () => {
    expect(profileFor(base, testmodul.id)).toEqual({
      birthYear: 1990,
      sex: 'female',
      heightCm: 175,
      activity: 2,
      goal: 'lose',
      targetWeightKg: null,
      safety: { herz: true, gelenke: false },
    })
  })
  it('ohne Profil: null', () => {
    expect(profileFor(null, 'testmodul')).toBeNull()
  })
})

describe('Modulwahl pro Nutzer (Entscheidung 9)', () => {
  const mods = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  it('nur freigegebene und gewählte Module', () => {
    expect(chosenModules(mods, ['b', 'x'])).toEqual([{ id: 'b' }])
    expect(chosenModules(mods, [])).toEqual([])
    expect(chosenModules(mods, undefined)).toEqual([])
  })
})

describe('Einrichtungsschritte der Module', () => {
  it('Testmodul hängt seinen Schritt mit Sicherheitsfragen an', () => {
    const steps = onboardingSteps(validateModules([{ folder: 'testmodul', description: testmodul }]))
    expect(steps.map((s) => s.step.id)).toEqual(['sicherheit', 'ziel'])
    expect(steps[0].module).toBe('testmodul')
    expect(steps[1].step.component).toBe('Schritt')
    expect(steps[0].step.safety?.map((q) => safetyKey('testmodul', q.id))).toEqual(['testmodul.herz', 'testmodul.gelenke'])
  })
  it('prüft IDs, Titel, Frage und Hinweis', () => {
    const bad: ModuleDescription = {
      ...testmodul,
      onboarding: [
        { id: 'Schritt', title: '' },
        { id: 'a', title: 'A', safety: [{ id: 'q', question: 'Frage?', hint: '' }, { id: 'q', question: 'Frage?', hint: 'x' }] },
      ],
    }
    try {
      validateModules([{ folder: 'testmodul', description: bad }])
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(RegistryError)
      const p = (e as RegistryError).problems
      expect(p.some((x) => x.includes('Einrichtungsschritt „Schritt“ ist ungültig'))).toBe(true)
      expect(p.some((x) => x.includes('ohne Titel'))).toBe(true)
      expect(p.some((x) => x.includes('braucht Frage und Hinweis'))).toBe(true)
      expect(p.some((x) => x.includes('„q“ ist doppelt'))).toBe(true)
    }
  })
})

describe('Einrichtungsschritte mit eigener Komponente', () => {
  it('fehlende Komponente wird gemeldet, vorhandene angenommen', async () => {
    const { existsSync } = await import('node:fs')
    const { join } = await import('node:path')
    const dir = join(__dirname, '../fixtures/modules')
    const hasFile = (f: string, c: string) => existsSync(join(dir, f, `${c}.svelte`))
    expect(() => validateModules([{ folder: 'testmodul', description: testmodul }], hasFile)).not.toThrow()
    const bad = { ...testmodul, onboarding: [{ id: 'x', title: 'X', component: 'Fehlt' }] }
    try {
      validateModules([{ folder: 'testmodul', description: bad }], hasFile)
      expect.unreachable()
    } catch (e) {
      expect((e as RegistryError).problems).toEqual(['Modul „testmodul“: Einrichtungsschritt „Fehlt.svelte“ fehlt.'])
    }
  })
})

describe('Kennzahlen des Kerns', () => {
  it('Server und Register kennen dieselben', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { CORE_METRICS } = await import('../../src/lib/registry')
    const src = readFileSync(join(__dirname, '../../../backend/pb_hooks/lib/core.js'), 'utf8')
    const server = JSON.parse(src.match(/const CORE_METRICS = (\[.*?\])/)![1])
    expect(server).toEqual(CORE_METRICS.map((m) => m.key))
  })
})
