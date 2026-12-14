// Ziel, Budget und Plan-Check in der App. Einstellungen über die Warteschlange (Regel 5),
// Körperdaten nur über getProfile (Entscheidung 12), Gewicht nur als Kennzahl core.gewicht_kg.
import { engine } from '../../web/src/lib/sync.svelte'
import { auth } from '../../web/src/lib/auth.svelte'
import { getProfile } from '../../web/src/lib/profile.svelte'
import { readMetric, latest, metricSourceActive, type MetricPoint } from '../../web/src/lib/metrics.svelte'
import { addDays, localDate } from '../../web/src/lib/dates'
import { adjust, age, bmi, CHECK_DAYS, daysBetween, exerciseBonus, exerciseShare, macros, makePlan, safetyCheck, type Adjustment, type Macros, type Plan, type SafetyResult } from './plan'
import type { Diet } from './foods'
import { totals, type Entry } from './entries'

const C = 'ernaehrung_settings'

export interface Settings {
  id: string
  user: string
  pace: number
  diet: Diet | ''
  avoid: string[] | null
  kcal_goal: number
  plan_start: string
  checked_on: string
  water_off: boolean
  fasting: boolean
  fast_hours: number
  /** Anteil des Trainingsverbrauchs in Prozent als Text; '' = Standard 50 */
  exercise_share: string
}

export const ziel = $state({ settings: null as Settings | null, weights: [] as MetricPoint[], burned: [] as MetricPoint[], loaded: false })

const BURNED = 'bewegung.verbrauch_kcal'

/** Trainingsverbrauch nur, wenn die Person das Modul Bewegung nutzt (sonst bleibt das Budget, wie es ist). */
async function loadBurned(refresh: boolean) {
  ziel.burned = metricSourceActive(BURNED) ? await readMetric('ernaehrung', BURNED, { refresh }) : []
}

/** Zusätzliche kcal durch Training an einem Tag (Anteil aus den Einstellungen). */
export function exerciseFor(date: string): { burned: number; share: number; bonus: number } {
  const share = exerciseShare(ziel.settings?.exercise_share)
  const burned = metricSourceActive(BURNED) ? (ziel.burned.find((m) => m.date === date)?.value ?? 0) : 0
  return { burned, share, bonus: exerciseBonus(burned, share) }
}

async function refresh() {
  const me = auth.user?.id
  ziel.settings = (((await engine.list(C)) as unknown as Settings[]).find((s) => s.user === me) ?? null) as Settings | null
}

export async function loadZiel(): Promise<void> {
  await refresh()
  ziel.weights = await readMetric('ernaehrung', 'core.gewicht_kg', { refresh: false })
  await loadBurned(false)
  const me = auth.user?.id
  if (me) {
    await engine.pull(C, `user = "${me}"`, (r) => r.user === me)
    await refresh()
    ziel.weights = await readMetric('ernaehrung', 'core.gewicht_kg')
    await loadBurned(true)
  }
  ziel.loaded = true
}

/** Einstellungen ändern oder beim ersten Mal anlegen (ID = ID der Person). */
export async function saveSettings(patch: Partial<Omit<Settings, 'id' | 'user'>>): Promise<void> {
  const me = auth.user!.id
  if (ziel.settings) await engine.update(C, ziel.settings.id, patch)
  else await engine.create(C, { id: me, user: me, pace: 0, diet: '', avoid: null, kcal_goal: 0, plan_start: '', checked_on: '', water_off: false, fasting: false, fast_hours: 0, exercise_share: '', ...patch })
  await refresh()
}

/** Neues Tempo oder Ziel: Plan beginnt heute neu, ein bestätigtes Plan-Check-Ziel verfällt. */
export async function restartPlan(patch: Partial<Omit<Settings, 'id' | 'user'>> = {}): Promise<void> {
  await saveSettings({ ...patch, kcal_goal: 0, plan_start: localDate(), checked_on: '' })
}

export type BudgetState =
  | { ok: false; missing: 'profile' | 'weight' }
  | {
      ok: true
      plan: Plan
      /** Budget ohne Training (Plan oder Plan-Check) */
      base: number
      /** Zuschlag durch Training an diesem Tag */
      exercise: { burned: number; share: number; bonus: number }
      /** Budget des Tages = base + Zuschlag */
      budget: number
      macros: Macros
      safety: SafetyResult
      weightKg: number
      fromCheck: boolean
    }

/** Budget für heute aus Profil, letztem Gewicht und Einstellungen. */
export function currentBudget(today = localDate()): BudgetState {
  const p = getProfile('ernaehrung')
  if (!p || !p.sex || !p.heightCm || !p.birthYear || !p.goal) return { ok: false, missing: 'profile' }
  const w = latest(ziel.weights, today)
  if (!w) return { ok: false, missing: 'weight' }
  const years = age(p.birthYear, today)
  const safety = safetyCheck(p.safety, bmi(w.value, p.heightCm))
  const plan = makePlan({
    sex: p.sex,
    kg: w.value,
    cm: p.heightCm,
    years,
    activity: p.activity ?? 2,
    goal: p.goal,
    targetKg: p.targetWeightKg ?? 0,
    pace: ziel.settings?.pace ?? 0,
    noDeficit: safety.noDeficit,
    today,
  })
  const confirmed = ziel.settings?.kcal_goal || 0
  // ein bestätigtes Ziel gilt nicht, wenn die Sicherheitsfragen ein Defizit ausschließen
  const fromCheck = confirmed > 0 && !(safety.noDeficit && confirmed < plan.tdee)
  const base = fromCheck ? confirmed : plan.kcal
  const exercise = exerciseFor(today)
  return { ok: true, plan, base, exercise, budget: base + exercise.bonus, macros: macros(base, p.goal, w.value, p.heightCm, years), safety, weightKg: w.value, fromCheck }
}

export interface Review {
  since: string
  weights: number
  adjustment: Adjustment | null
}

/** Plan-Check fällig? Alle 14 Tage nach Planbeginn bzw. letztem Check. */
export function dueReview(entries: Entry[], today = localDate()): Review | null {
  const s = ziel.settings
  const b = currentBudget(today)
  if (!s?.plan_start || !b.ok) return null
  const since = s.checked_on || s.plan_start
  if (daysBetween(since, today) < CHECK_DAYS) return null
  const from = s.plan_start
  const pts = ziel.weights.filter((w) => w.date >= from && w.date <= today).map((w) => ({ date: w.date, kg: w.value }))
  // Essen der letzten 14 Tage (ohne heute, der Tag läuft noch)
  const start = addDays(today, -CHECK_DAYS)
  const days = new Map<string, Entry[]>()
  for (const e of entries) if (e.date >= start && e.date < today) days.set(e.date, [...(days.get(e.date) || []), e])
  // ein Tag zählt, wenn mindestens die Hälfte des Budgets getrackt ist
  const tracked = [...days.values()].map((list) => totals(list).kcal).filter((k) => k >= b.base / 2)
  const avgIntake = tracked.length ? tracked.reduce((a, c) => a + c, 0) / tracked.length : undefined
  const adjustment = adjust({
    weights: pts,
    currentKcal: b.base,
    plannedPace: b.plan.pace,
    floor: b.plan.floor,
    goal: getProfile('ernaehrung')!.goal!,
    avgIntake,
    trackedDays: tracked.length,
  })
  return { since, weights: pts.length, adjustment }
}

/** Plan-Check beantworten: neues Ziel übernehmen (kcal) oder behalten (null). */
export async function answerReview(kcal: number | null): Promise<void> {
  await saveSettings({ ...(kcal ? { kcal_goal: kcal } : {}), checked_on: localDate() })
}

export async function afterSync(): Promise<void> {
  await refresh()
  await loadBurned(false)
}
