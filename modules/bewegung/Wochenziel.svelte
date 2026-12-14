<script lang="ts">
  // Wochenziel: in der Einrichtung als Schritt des Moduls (onvalidate speichert), auf der Seite mit eigenem Knopf.
  import { onMount, untrack } from 'svelte'
  import type { OnboardingStepProps } from '../../web/src/lib/registry'
  import { DEFAULT_WEEKLY_GOAL, WEEKLY_GOALS, einstellungen, loadEinstellungen, saveEinstellungen } from './einstellungen.svelte'
  import { TB } from './texte'

  let { onvalidate, onsaved }: Partial<OnboardingStepProps> & { onsaved?: () => void } = $props()

  let goal = $state(0)
  let saved = $state(false)
  let error = $state('')

  onMount(async () => {
    if (!einstellungen.loaded) await loadEinstellungen()
    goal = einstellungen.settings?.weekly_goal || DEFAULT_WEEKLY_GOAL
  })

  async function save(): Promise<boolean> {
    error = ''
    saved = false
    if (!WEEKLY_GOALS.includes(goal)) {
      error = TB.errGoal
      return false
    }
    await saveEinstellungen({ weekly_goal: goal })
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
  <fieldset class="group">
    <legend>{TB.goalQuestion}</legend>
    <div class="chips">
      {#each WEEKLY_GOALS as n (n)}
        <button type="button" class="chip" aria-pressed={goal === n} onclick={() => (goal = n)}>
          {TB.goalOption(n)}{n === DEFAULT_WEEKLY_GOAL ? ` (${TB.goalRecommended})` : ''}
        </button>
      {/each}
    </div>
  </fieldset>
  <p class="small muted">{TB.goalHint}</p>
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
  {#if onsaved}
    <button class="btn" type="submit">{TB.save}</button>
    {#if saved}<p class="small" role="status">{TB.saved}</p>{/if}
  {/if}
</form>

<style>
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  p { margin: 0; }
</style>
