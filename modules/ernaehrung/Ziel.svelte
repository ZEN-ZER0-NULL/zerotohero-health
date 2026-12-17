<script lang="ts">
  // Tempo, Ernährungsform und Unverträglichkeiten. In der Einrichtung als Schritt des Moduls
  // (onvalidate speichert), auf der Seite mit eigenem Knopf. Unverträglichkeiten gibt es nur
  // auf der Seite: sie filtern die Lebensmittelsuche und gehören nicht zum Einstieg.
  import { onMount, untrack } from 'svelte'
  import type { OnboardingStepProps } from '../../web/src/lib/registry'
  import { ALLERGENS, fmt, type Diet } from './foods'
  import { DEFAULT_PACE, GAIN_PACES, LOSE_PACES } from './plan'
  import { loadZiel, restartPlan, saveSettings, ziel } from './ziel.svelte'
  import { TE } from './texte'

  let { onvalidate, goal, onsaved }: Partial<OnboardingStepProps> & { goal: OnboardingStepProps['goal']; onsaved?: () => void } = $props()

  let pace = $state(0)
  let diet = $state<Diet | ''>('')
  let avoid = $state<string[]>([])
  let own = $state('')
  let error = $state('')
  let saved = $state(false)
  let loaded = false
  const inSetup = $derived(!onsaved)

  function fill() {
    const s = ziel.settings
    pace = s?.pace || 0
    diet = s?.diet || ''
    avoid = [...(s?.avoid || [])]
    loaded = true
  }

  onMount(async () => {
    if (!ziel.loaded) await loadZiel()
    // Hat die Person schon gewählt, während die Einstellungen luden, bleibt ihre Wahl
    if (!loaded) fill()
  })
  /** erste Eingabe der Person: gespeicherte Einstellungen danach nicht mehr übernehmen */
  const touch = () => (loaded = true)
  untrack(() => ziel.loaded && fill())

  const paces = $derived(goal === 'gain' ? GAIN_PACES : goal === 'lose' ? LOSE_PACES : [])
  const chosenPace = $derived(pace || (goal === 'gain' ? DEFAULT_PACE.gain : DEFAULT_PACE.lose))
  const ownTerms = $derived(avoid.filter((a) => !ALLERGENS.some((x) => x.id === a)))

  const toggle = (id: string) => (touch(), avoid = avoid.includes(id) ? avoid.filter((a) => a !== id) : [...avoid, id])
  function addOwn() {
    touch()
    const t = own.trim().slice(0, 40)
    if (t && !avoid.includes(t) && avoid.length < 30) avoid = [...avoid, t]
    own = ''
  }

  async function save(): Promise<boolean> {
    error = ''
    saved = false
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
  {#if paces.length}
    <fieldset class="group">
      <legend>{TE.paceTitle(goal)}</legend>
      <div class="chips">
        {#each paces as p (p)}
          <button type="button" class="chip" aria-pressed={chosenPace === p} onclick={() => (touch(), (pace = p))}>
            {TE.paceOption(fmt(p, 2))}{p === DEFAULT_PACE[goal === 'gain' ? 'gain' : 'lose'] ? ` (${TE.paceRecommended})` : ''}
          </button>
        {/each}
      </div>
      <p class="small muted">{TE.paceHint}</p>
    </fieldset>
  {/if}

  <fieldset class="group">
    <legend>{TE.dietTitle}</legend>
    <div class="chips">
      {#each Object.entries(TE.diets) as [id, label] (id)}
        <button type="button" class="chip" aria-pressed={diet === id} onclick={() => (touch(), (diet = id as Diet))}>{label}</button>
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
</style>
