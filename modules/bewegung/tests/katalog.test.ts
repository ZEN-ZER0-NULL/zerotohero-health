import { describe, expect, it } from 'vitest'
import { ACTIVITIES, EXERCISES, INTENSITIES, activity, defaultIntensity, intensitiesOf, searchExercises } from '../katalog'

describe('Startkatalog', () => {
  it('Codes sind fünfstellig und einmalig, MET-Werte plausibel', () => {
    const codes = ACTIVITIES.map((a) => a.code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const a of ACTIVITIES) {
      expect(a.code).toMatch(/^\d{5}$/)
      expect(a.met).toBeGreaterThan(1)
      expect(a.met).toBeLessThan(25)
    }
  })

  it('jede Übung hat eine eindeutige ID, mindestens eine Stufe, nur bekannte Codes', () => {
    const ids = EXERCISES.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const e of EXERCISES) {
      expect(intensitiesOf(e).length, e.id).toBeGreaterThan(0)
      for (const i of INTENSITIES) if (e.levels[i]) expect(activity(e.levels[i]), `${e.id} ${i}`).not.toBeNull()
    }
  })

  it('höhere Stufe heißt nie weniger MET', () => {
    for (const e of EXERCISES) {
      const mets = intensitiesOf(e).map((i) => activity(e.levels[i])!.met)
      expect([...mets].sort((a, b) => a - b), e.id).toEqual(mets)
    }
  })

  it('Stichproben gegen die Wertetabelle des Compendium 2024', () => {
    expect(activity('02022')?.met).toBe(3.8)
    expect(activity('01220')?.met).toBe(6.0)
    expect(activity('17200')?.met).toBe(4.8)
    expect(activity('02214')?.met).toBe(11.0)
  })

  it('jede Aktivität wird von einer Übung genutzt', () => {
    const used = new Set(EXERCISES.flatMap((e) => Object.values(e.levels)))
    expect(ACTIVITIES.filter((a) => !used.has(a.code)).map((a) => a.code)).toEqual([])
  })

  it('Voreinstellung mittel, sonst erste Stufe', () => {
    expect(defaultIntensity({ levels: { light: '02024', moderate: '02022' } })).toBe('moderate')
    expect(defaultIntensity({ levels: { vigorous: '02058' } })).toBe('vigorous')
  })

  it('Suche ohne Umlaute und Groß-/Kleinschreibung, eigene Übungen zuerst', () => {
    expect(searchExercises(EXERCISES, 'liegestutze').map((e) => e.id)).toEqual(['liegestuetze'])
    expect(searchExercises(EXERCISES, 'STÜTZ').map((e) => e.id)).toEqual(['liegestuetze', 'seitstuetz', 'unterarmstuetz'])
    const own = { id: 'x', name: 'Stützen am Tisch', measure: 'reps' as const, levels: { light: '02024' }, own: true }
    expect(searchExercises([...EXERCISES, own], 'stütz')[0].id).toBe('x')
  })
})
