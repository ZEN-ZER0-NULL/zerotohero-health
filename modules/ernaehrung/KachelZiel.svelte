<script lang="ts">
  // Kachel ganz oben auf dem Dashboard (Entscheidung 47): wie viel des Weges zum Wunschgewicht
  // geschafft ist, wie viele Tage noch fehlen und das voraussichtliche Zieldatum.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt } from './foods'
  import { afterSync, currentGoal, loadZiel, ziel } from './ziel.svelte'
  import { syncState } from '../../web/src/lib/sync.svelte'
  import { getProfile } from '../../web/src/lib/profile.svelte'
  import { longDate } from '../../web/src/lib/dates'

  const g = $derived(currentGoal())
  const p = $derived(getProfile('ernaehrung'))
  onMount(() => {
    if (!ziel.loaded) void loadZiel()
  })
  // neues Gewicht auf dem Dashboard: nach dem Abgleich neu rechnen
  $effect(() => {
    if (!syncState.syncing && ziel.loaded) void afterSync()
  })
</script>

{#if g.ok}
  {@const target = fmt(p?.targetWeightKg ?? 0, 1)}
  {#if g.progress.reached}
    <p class="big"><strong>100 %</strong></p>
    <p data-testid="goal-reached">{TE.goalReached(target)}</p>
  {:else}
    <p class="sr-only" data-testid="goal-summary">{TE.goalA11y(g.progress.percent, g.date ? TE.goalDays(g.days) : TE.goalNoDate, g.date ? TE.goalDate(longDate(g.date)) : TE.goalRemaining(fmt(g.progress.remainingKg, 1), target))}</p>
    <div class="head" aria-hidden="true">
      <p class="big"><strong>{TE.goalPercent(g.progress.percent)}</strong> {TE.goalPercentText}</p>
      {#if g.date}<p class="days">{TE.goalDays(g.days)}</p>{/if}
    </div>
    <div class="track" aria-hidden="true"><div class="fill" style:width="{g.progress.percent}%"></div></div>
    <p class="small muted line" aria-hidden="true">
      {TE.goalRemaining(fmt(g.progress.remainingKg, 1), target)}{#if g.date}{' · '}{TE.goalDate(longDate(g.date))}{/if}
    </p>
    {#if !g.date}<p class="small muted">{TE.goalNoDate}</p>{/if}
  {/if}
{:else if p?.goal === 'maintain'}
  <p class="small muted">{TE.goalMaintain}</p>
{:else if g.reason === 'weight'}
  <p class="small muted">{TE.budgetMissingWeight}</p>
{:else if g.reason === 'profile'}
  <p class="small muted">{TE.budgetMissingProfile}</p>
{:else}
  <p class="small muted">{TE.goalNoTarget}</p>
{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
  .big { margin: var(--space-2) 0 var(--space-3); font-weight: 600; color: var(--fg-2); }
  .big strong { font-size: var(--fs-hero); font-weight: 800; color: var(--fg); font-variant-numeric: tabular-nums; letter-spacing: -.05em; line-height: .95; margin-right: 6px; }
  .days { margin: 0; white-space: nowrap; font-weight: 700; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
  .track { height: 8px; background: var(--fill-strong); border-radius: var(--radius-bar); overflow: hidden; }
  .fill { height: 100%; background: var(--accent, var(--primary)); transition: width .4s ease; }
  .line { margin: var(--space-3) 0 0; }
</style>
