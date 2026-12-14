import { describe, expect, it } from 'vitest'
import { adjust, bmr, exerciseBonus, exerciseShare, kcalFloor, macros, makePlan, safetyCheck, tdee, trend, weekStatus } from '../plan'

const base = { sex: 'female' as const, kg: 80, cm: 170, years: 35, activity: 2, targetKg: 70, pace: 0, today: '2027-01-01' }

describe('Grundwerte', () => {
  it('Mifflin-St Jeor', () => {
    expect(bmr('female', 80, 170, 35)).toBeCloseTo(1526.5)
    expect(bmr('male', 80, 170, 35)).toBeCloseTo(1692.5)
  })
  it('PAL nach DGE, Stufe 2 = 1,45', () => {
    expect(tdee(1000, 1)).toBeCloseTo(1250)
    expect(tdee(1000, 2)).toBeCloseTo(1450)
    expect(tdee(1000, 5)).toBeCloseTo(2200)
    expect(tdee(1000, 0)).toBeCloseTo(1450)
  })
  it('Untergrenze', () => {
    expect(kcalFloor('female')).toBe(1200)
    expect(kcalFloor('male')).toBe(1500)
  })
})

describe('Plan', () => {
  it('Abnehmen mit Standardtempo 0,5 kg', () => {
    const p = makePlan({ ...base, goal: 'lose' })
    expect(p.tdee).toBe(2213) // 1526,5 × 1,45
    expect(p.kcal).toBe(1660) // 2213 − 550
    expect(p.pace).toBe(0.5)
    expect(p.weeks).toBe(20)
    expect(p.date).toBe('2027-05-21')
    expect(p.warnings).toEqual([])
  })
  it('Tempo über 1 % wird gekappt', () => {
    const p = makePlan({ ...base, goal: 'lose', pace: 1 })
    expect(p.pace).toBeCloseTo(0.8)
    expect(p.warnings[0]).toMatchObject({ code: 'too_fast', maxPace: 0.8 })
  })
  it('Untergrenze hält', () => {
    const p = makePlan({ ...base, kg: 60, cm: 160, years: 50, activity: 1, goal: 'lose', targetKg: 55, pace: 1 })
    expect(p.kcal).toBe(1200)
    expect(p.warnings.map((w) => w.code)).toContain('floor')
  })
  it('kein Defizit nach den Sicherheitsfragen', () => {
    const p = makePlan({ ...base, goal: 'lose', noDeficit: true })
    expect(p.kcal).toBe(2210)
    expect(p.pace).toBe(0)
    expect(p.warnings).toEqual([{ code: 'no_deficit' }])
  })
  it('Halten und Zunehmen', () => {
    expect(makePlan({ ...base, goal: 'maintain' }).kcal).toBe(2210)
    expect(makePlan({ ...base, goal: 'gain', targetKg: 0 }).kcal).toBe(2460)
    const g = makePlan({ ...base, kg: 60, goal: 'gain', targetKg: 65, pace: 0.5 })
    expect(g.pace).toBeCloseTo(-0.3)
    expect(g.kcal).toBeGreaterThan(g.tdee)
  })
  it('Wunschgewicht auf der falschen Seite', () => {
    expect(makePlan({ ...base, goal: 'lose', targetKg: 85 }).warnings).toEqual([{ code: 'target_wrong_side' }])
  })
})

describe('Makros', () => {
  it('Summe passt zu den Kalorien, Eiweiß nach Bezugsgewicht', () => {
    const m = macros(1660, 'lose', 80, 170, 35)
    expect(m.protein).toBe(116) // 1,6 g × 72,25 kg (BMI 25)
    expect(Math.abs(m.protein * 4 + m.fat * 9 + m.carbs * 4 - 1660)).toBeLessThan(10)
    expect(macros(2000, 'maintain', 70, 175, 70).protein).toBe(70)
  })
})

describe('Sicherheit', () => {
  it('kein Defizit bei Schwangerschaft, Stillzeit, Essstörung, Untergewicht', () => {
    expect(safetyCheck({ pregnant: true }, 22).noDeficit).toBe(true)
    expect(safetyCheck({ breastfeeding: true }, 22).noDeficit).toBe(true)
    expect(safetyCheck({ eating_disorder: true }, 22).noDeficit).toBe(true)
    expect(safetyCheck({}, 17.5).reasons).toEqual(['underweight'])
    expect(safetyCheck({}, 22).noDeficit).toBe(false)
  })
  it('Diabetes: nur Hinweis', () => {
    expect(safetyCheck({ diabetes: true }, 30)).toMatchObject({ noDeficit: false, diabetesNote: true })
  })
})

describe('Wochenschnitt', () => {
  it('Schnitt der getrackten Tage ab Montag bis heute', () => {
    const daily = [
      { date: '2026-12-13', kcal: 5000 }, // Sonntag der Vorwoche
      { date: '2026-12-14', kcal: 1800 },
      { date: '2026-12-15', kcal: 2200 },
      { date: '2026-12-16', kcal: 0 },
    ]
    expect(weekStatus(daily, 1900, '2026-12-16')).toEqual({ start: '2026-12-14', trackedDays: 2, average: 2000, difference: 100 })
    expect(weekStatus([], 1900, '2026-12-16').trackedDays).toBe(0)
  })
})

describe('Plan-Check', () => {
  const weights = [
    { date: '2027-01-01', kg: 80 },
    { date: '2027-01-08', kg: 79.9 },
    { date: '2027-01-15', kg: 79.8 },
    { date: '2027-01-22', kg: 79.7 },
  ]
  it('Trend in kg pro Tag', () => {
    expect(trend(weights)! * 7).toBeCloseTo(-0.1)
  })
  it('langsamer als geplant: weniger kcal, höchstens 200', () => {
    const a = adjust({ weights, currentKcal: 1800, plannedPace: 0.5, floor: 1200, goal: 'lose' })!
    expect(a.observed).toBeCloseTo(0.1)
    expect(a.kcal).toBe(1600)
    expect(a.basis).toBe('deviation')
  })
  it('mit Essensprotokoll: Umsatz geschätzt', () => {
    const a = adjust({ weights, currentKcal: 1800, plannedPace: 0.5, floor: 1200, goal: 'lose', avgIntake: 1900, trackedDays: 20 })!
    expect(a.estimatedTdee).toBe(2010)
    expect(a.kcal).toBe(1600)
  })
  it('zu wenige Werte oder zu kurzer Zeitraum: kein Vorschlag', () => {
    expect(adjust({ weights: weights.slice(0, 3), currentKcal: 1800, plannedPace: 0.5, floor: 1200, goal: 'lose' })).toBeNull()
    const short = weights.map((w, i) => ({ ...w, date: `2027-01-0${i + 1}` }))
    expect(adjust({ weights: short, currentKcal: 1800, plannedPace: 0.5, floor: 1200, goal: 'lose' })).toBeNull()
  })
  it('Untergrenze gilt, kleine Abweichung ändert nichts', () => {
    expect(adjust({ weights, currentKcal: 1300, plannedPace: 0.5, floor: 1200, goal: 'lose' })!.kcal).toBe(1200)
    expect(adjust({ weights, currentKcal: 1800, plannedPace: 0.1, floor: 1200, goal: 'lose' })!.change).toBe(0)
  })
})

describe('Training im Budget (Entscheidung 4)', () => {
  it('Anteil: leer heißt 50 %, 0 heißt aus, Unbekanntes fällt auf 50 % zurück', () => {
    expect(exerciseShare('')).toBe(50)
    expect(exerciseShare(undefined)).toBe(50)
    expect(exerciseShare('0')).toBe(0)
    expect(exerciseShare('100')).toBe(100)
    expect(exerciseShare('33')).toBe(50)
  })
  it('Zuschlag = Verbrauch × Anteil, auf 10 kcal gerundet', () => {
    expect(exerciseBonus(300, 50)).toBe(150)
    expect(exerciseBonus(287, 50)).toBe(140)
    expect(exerciseBonus(287, 75)).toBe(220)
    expect(exerciseBonus(300, 0)).toBe(0)
    expect(exerciseBonus(0, 50)).toBe(0)
  })
  it('Wochenschnitt vergleicht mit dem Budget der getrackten Tage', () => {
    const daily = [
      { date: '2026-12-14', kcal: 2100 },
      { date: '2026-12-15', kcal: 1900 },
    ]
    // Montag mit Training: Budget 2100, Dienstag 1900 → im Schnitt genau im Budget
    const budget = (d: string) => (d === '2026-12-14' ? 2100 : 1900)
    expect(weekStatus(daily, budget, '2026-12-16')).toEqual({ start: '2026-12-14', trackedDays: 2, average: 2000, difference: 0 })
  })
})
