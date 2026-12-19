<script lang="ts">
  // Tempo, Ernährungsform und Unverträglichkeiten. In der Einrichtung als Schritt des Moduls
  // (onvalidate speichert), auf der Seite mit eigenem Knopf. Unverträglichkeiten gibt es nur
  // auf der Seite: sie filtern die Lebensmittelsuche und gehören nicht zum Einstieg.
  // Beim Abnehmen wählt die Person das tägliche Defizit (gespeichert als Tempo) und sieht
  // gleich ihr Zieldatum (Entscheidung 47).
  import { onMount, untrack } from 'svelte'
  import type { OnboardingStepProps } from '../../web/src/lib/registry'
  import { ALLERGENS, fmt, type Diet } from './foods'
  import { age, bmi, DEFAULT_PACE, DEFICIT_MAX, DEFICIT_MIN, deficitFromPace, GAIN_PACES, LOSE_PACES, makePlan, paceFromDeficit, parseDeficit, safetyCheck } from './plan'
  import { loadZiel, restartPlan, saveSettings, ziel } from './ziel.svelte'
  import { TE } from './texte'
  import { getProfile } from '../../web/src/lib/profile.svelte'
  import { latest } from '../../web/src/lib/metrics.svelte'
  import { localDate, longDate } from '../../web/src/lib/dates'

  let { onvalidate, goal, body, onsaved }: Partial<OnboardingStepProps> & { goal: OnboardingStepProps['goal']; onsaved?: () => void } = $props()

  let pace = $state(0)
  /** eigenes Defizit, wie getippt; leer = eine der Vorgaben */
  let custom = $state('')
  let diet = $state<Diet | ''>('')
  let avoid = $state<string[]>([])
  let own = $state('')
  let error = $state('')
  let saved = $state(false)
  let loaded = false
  const inSetup = $derived(!onsaved)

  // Felder, die die Person schon bedient hat: gespeicherte Einstellungen überschreiben sie nicht,
  // auch wenn sie erst danach geladen sind. Die übrigen Felder füllen sich trotzdem.
  const touched = { pace: false, diet: false, avoid: false }

  function fill() {
    const s = ziel.settings
    if (!touched.pace) {
      pace = s?.pace || 0
      // gespeichertes Tempo ohne passende Vorgabe: als eigenes Defizit zeigen
      custom = goal === 'lose' && pace > 0 && !LOSE_PACES.some((p) => Math.abs(p - pace) < 1e-6) ? String(deficitFromPace(pace)) : ''
    }
    if (!touched.diet) diet = s?.diet || ''
    if (!touched.avoid) avoid = [...(s?.avoid || [])]
    loaded = true
  }

  let ready: Promise<void> = Promise.resolve()
  onMount(() => {
    ready = (async () => {
      if (!ziel.loaded) await loadZiel()
      if (!loaded) fill()
    })()
  })
  const touch = (field: keyof typeof touched) => (touched[field] = true)
  untrack(() => ziel.loaded && fill())

  const paces = $derived(goal === 'gain' ? GAIN_PACES : goal === 'lose' ? LOSE_PACES : [])
  const customKcal = $derived(goal === 'lose' && custom.trim() ? parseDeficit(custom) : null)
  const chosenPace = $derived(customKcal !== null ? paceFromDeficit(customKcal) : pace || (goal === 'gain' ? DEFAULT_PACE.gain : DEFAULT_PACE.lose))
  const presetPressed = (p: number) => !custom.trim() && Math.abs(chosenPace - p) < 1e-6

  // Vorschau: Zieldatum und Budget mit den Angaben bisher (Einrichtung) oder aus Profil und Gewicht (Seite)
  const today = localDate()
  const facts = $derived.by(() => {
    if (body) return body
    const p = getProfile('ernaehrung')
    return {
      weightKg: latest(ziel.weights, today)?.value ?? null,
      targetKg: p?.targetWeightKg ?? null,
      sex: p?.sex ?? null,
      heightCm: p?.heightCm ?? null,
      birthYear: p?.birthYear ?? null,
      activity: p?.activity ?? null,
      safety: p?.safety ?? {},
    }
  })
  const safety = $derived(safetyCheck(facts.safety, facts.weightKg && facts.heightCm ? bmi(facts.weightKg, facts.heightCm) : 0))
  const noDeficit = $derived(goal === 'lose' && safety.noDeficit)
  const preview = $derived.by(() => {
    const f = facts
    if (goal !== 'lose' && goal !== 'gain') return null
    if (!f.weightKg || !f.heightCm || !f.birthYear || !f.sex) return { missing: true as const }
    if (!f.targetKg) return { noTarget: true as const }
    const plan = makePlan({
      sex: f.sex,
      kg: f.weightKg,
      cm: f.heightCm,
      years: age(f.birthYear, today),
      activity: f.activity ?? 2,
      goal,
      targetKg: f.targetKg,
      pace: chosenPace,
      noDeficit: safety.noDeficit,
      today,
    })
    return { plan, kg: Math.abs(f.weightKg - f.targetKg) }
  })
  const ownTerms = $derived(avoid.filter((a) => !ALLERGENS.some((x) => x.id === a)))

  const toggle = (id: string) => (touch('avoid'), avoid = avoid.includes(id) ? avoid.filter((a) => a !== id) : [...avoid, id])
  function addOwn() {
    touch('avoid')
    const t = own.trim().slice(0, 40)
    if (t && !avoid.includes(t) && avoid.length < 30) avoid = [...avoid, t]
    own = ''
  }

  async function save(): Promise<boolean> {
    error = ''
    saved = false
    // Speichern vor dem Laden: erst gespeicherte Werte in die unberührten Felder übernehmen
    await ready
    if (goal === 'lose' && !noDeficit && custom.trim() && customKcal === null) {
      error = TE.errDeficit(DEFICIT_MIN, DEFICIT_MAX)
      return false
    }
    if (!diet) {
      error = TE.errDiet
      return false
    }
    const patch = {
      pace: paces.length ? chosenPace : 0,
      diet,
      ...(inSetup ? {} : { avoid: avoid.length ? [...avoid] : null }),
    }
    const s = ziel.settings
    // neues Tempo: Plan beginnt neu; nur Ernährungsform geändert: Plan läuft weiter
    if (!s || !s.plan_start || s.pace !== patch.pace) await restartPlan(patch)
    else await saveSettings(patch)
    return true
  }

  untrack(() => onvalidate?.(save))

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (await save()) {
      saved = true
      onsaved?.()
    }
  }
</script>

<form class="stack" onsubmit={submit} novalidate>
  {#if goal === 'lose' && noDeficit}
    <p class="banner warn" role="status">{TE.warnings.no_deficit} {TE.noDeficitBecause(safety.reasons.map((r) => TE.safetyReasons[r]).join(', '))}</p>
  {:else if goal === 'lose'}
    <fieldset class="group">
      <legend>{TE.deficitTitle}</legend>
      <div class="chips">
        {#each LOSE_PACES as p (p)}
          <button type="button" class="chip" aria-pressed={presetPressed(p)} onclick={() => (touch('pace'), (pace = p), (custom = ''))}>
            {TE.deficitOption(fmt(deficitFromPace(p), 0), fmt(p, 2))}{p === DEFAULT_PACE.lose ? ` (${TE.paceRecommended})` : ''}
          </button>
        {/each}
      </div>
      <label class="field own">
        <span>{TE.deficitOwn(DEFICIT_MIN, DEFICIT_MAX)}</span>
        <input type="text" inputmode="numeric" maxlength="5" bind:value={custom} oninput={() => touch('pace')} aria-invalid={!!custom.trim() && customKcal === null} />
      </label>
      <p class="small muted">{TE.deficitHint}</p>
    </fieldset>
  {:else if paces.length}
    <fieldset class="group">
      <legend>{TE.paceTitle(goal)}</legend>
      <div class="chips">
        {#each paces as p (p)}
          <button type="button" class="chip" aria-pressed={chosenPace === p} onclick={() => (touch('pace'), (pace = p))}>
            {TE.paceOption(fmt(p, 2))}{p === DEFAULT_PACE[goal === 'gain' ? 'gain' : 'lose'] ? ` (${TE.paceRecommended})` : ''}
          </button>
        {/each}
      </div>
      <p class="small muted">{TE.paceHint}</p>
    </fieldset>
  {/if}

  {#if preview && !noDeficit}
    <section class="preview" aria-label={TE.previewTitle} data-testid="goal-preview">
      {#if 'missing' in preview}
        <p class="small muted">{TE.previewMissing}</p>
      {:else if 'noTarget' in preview}
        <p class="small muted">{TE.previewNoTarget}</p>
      {:else}
        {#if preview.plan.date}
          <p class="date">{TE.previewDate(longDate(preview.plan.date))}</p>
          <p class="small">{TE.previewDays(Math.round(preview.plan.weeks * 7), fmt(preview.kg, 1))} {TE.previewBudget(fmt(preview.plan.kcal, 0))}</p>
        {/if}
        {#each preview.plan.warnings as w (w.code)}
          <p class="small warn">
            {#if w.code === 'too_fast'}{TE.warnings.too_fast(fmt(w.maxPace, 2))}
            {:else if w.code === 'floor'}{TE.warnings.floor(fmt(w.floor, 0), fmt(w.pace, 2))}
            {:else if w.code === 'below_bmr'}{TE.warnings.below_bmr(fmt(w.bmr, 0))}
            {:else if w.code === 'target_wrong_side'}{TE.warnings.target_wrong_side}
            {:else}{TE.warnings.no_deficit}{/if}
          </p>
        {/each}
      {/if}
    </section>
  {/if}

  <fieldset class="group">
    <legend>{TE.dietTitle}</legend>
    <div class="chips">
      {#each Object.entries(TE.diets) as [id, label] (id)}
        <button type="button" class="chip" aria-pressed={diet === id} onclick={() => (touch('diet'), (diet = id as Diet))}>{label}</button>
      {/each}
    </div>
  </fieldset>

  {#if !inSetup}
  <fieldset class="group">
    <legend>{TE.avoidTitle}</legend>
    <div class="chips">
      {#each ALLERGENS as a (a.id)}
        <button type="button" class="chip" aria-pressed={avoid.includes(a.id)} onclick={() => toggle(a.id)}>{a.label}</button>
      {/each}
      {#each ownTerms as t (t)}
        <button type="button" class="chip" aria-pressed="true" aria-label={TE.avoidRemove(t)} onclick={() => toggle(t)}>{t} ✕</button>
      {/each}
    </div>
    <div class="row add">
      <label class="field grow"><span>{TE.avoidOwn}</span><input type="text" maxlength="40" bind:value={own} onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), addOwn())} /></label>
      <button type="button" class="btn secondary" onclick={addOwn}>{TE.avoidAdd}</button>
    </div>
    <p class="small muted">{TE.avoidHint}</p>
  </fieldset>
  {/if}

  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
  {#if saved}<p class="small" role="status">{TE.settingsSaved}</p>{/if}
  {#if onsaved}<button class="btn big" type="submit">{TE.save}</button>{/if}
</form>

<style>
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .add { align-items: flex-end; margin-top: 10px; }
  .own { margin-top: 10px; }
  .preview { border-left: 3px solid var(--accent, var(--peach)); padding-left: var(--space-3); }
  .preview p { margin: 0 0 var(--space-2); }
  .preview .date { font-size: var(--fs-lg); font-weight: 700; }
  .warn { color: var(--fg-2); }
</style>
