<script lang="ts">
  // Eingabefelder der Grunddaten, gemeinsam für Einrichtung und Profil.
  import { ACTIVITIES, GOALS, SEXES, type Draft } from '../lib/profile'
  import { T } from '../lib/texte'

  let { draft = $bindable(), errors, part }: { draft: Draft; errors: Record<string, string>; part: 'basics' | 'activity' | 'goal' | 'all' } = $props()
  const show = (p: string) => part === 'all' || part === p
</script>

{#if show('basics')}
  <label class="field">
    <span>{T.birthYear}</span>
    <input type="text" inputmode="numeric" autocomplete="bday-year" maxlength="4" bind:value={draft.birth_year} aria-invalid={!!errors.birth_year} />
    {#if errors.birth_year}<small class="err">{T.errFields.birth_year}</small>{/if}
  </label>
  <fieldset class="group">
    <legend>{T.sexLabel}</legend>
    <div class="chips">
      {#each SEXES as s (s)}
        <button type="button" class="chip" aria-pressed={draft.sex === s} onclick={() => (draft.sex = s)}>{T.sexes[s]}</button>
      {/each}
    </div>
    <p class="small muted">{T.sexHint}</p>
    {#if errors.sex}<small class="err">{T.errFields.sex}</small>{/if}
  </fieldset>
  <label class="field">
    <span>{T.height}</span>
    <input type="text" inputmode="decimal" maxlength="5" bind:value={draft.height_cm} aria-invalid={!!errors.height_cm} />
    {#if errors.height_cm}<small class="err">{T.errFields.height_cm}</small>{/if}
  </label>
{/if}

{#if show('activity')}
  <fieldset class="group">
    <legend>{T.activityLabel}</legend>
    <p class="small muted">{T.activityHint}</p>
    <ul class="list">
      {#each ACTIVITIES as a (a)}
        <li>
          <button type="button" class="item" aria-pressed={draft.activity === a} onclick={() => (draft.activity = a)}>
            <span class="radio" aria-hidden="true"></span>
            <span class="grow">
              <span class="title">{T.activities[a].label}</span>
              <span class="sub wrap">{T.activities[a].example}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
    {#if errors.activity}<small class="err">{T.errFields.activity}</small>{/if}
  </fieldset>
{/if}

{#if show('goal')}
  <fieldset class="group">
    <legend>{T.goalLabel}</legend>
    <div class="chips">
      {#each GOALS as g (g)}
        <button type="button" class="chip" aria-pressed={draft.goal === g} onclick={() => (draft.goal = g)}>{T.goals[g]}</button>
      {/each}
    </div>
    {#if errors.goal}<small class="err">{T.errFields.goal}</small>{/if}
  </fieldset>
  <label class="field">
    <span>{T.targetWeight}</span>
    <input type="text" inputmode="decimal" maxlength="5" bind:value={draft.target_weight_kg} aria-invalid={!!errors.target_weight_kg} />
    {#if errors.target_weight_kg}<small class="err">{T.errFields.target_weight_kg}</small>{/if}
  </label>
{/if}

<style>
  .group { border: 0; padding: 0; margin: 0; display: grid; gap: 8px; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .err { color: var(--red); display: block; margin-top: 4px; }
  .wrap { white-space: normal !important; }
  .radio { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--line-strong); flex: none; }
  .item[aria-pressed='true'] .radio { border-color: var(--primary); background: radial-gradient(var(--primary) 45%, transparent 50%); }
  .item[aria-pressed='true'] .title { color: var(--primary); font-weight: 650; }
</style>
