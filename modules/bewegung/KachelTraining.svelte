<script lang="ts">
  // Kachel unter „Heute“: Wochenstand gegen das Wochenziel und Trainingszeit von heute.
  import { onMount } from 'svelte'
  import { TB } from './texte'
  import { einstellungen, loadEinstellungen } from './einstellungen.svelte'
  import { training, loadTraining, afterSync } from './training.svelte'
  import { daySum, weekTrainings } from './training'
  import { localDate } from '../../web/src/lib/dates'
  import { syncState } from '../../web/src/lib/sync.svelte'

  const today = localDate()
  const week = $derived(weekTrainings(training.entries, today))
  const sum = $derived(daySum(training.entries, today))

  onMount(() => {
    void loadEinstellungen()
    void loadTraining()
  })
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })
</script>

{#if einstellungen.settings?.weekly_goal}
  {@const goal = einstellungen.settings.weekly_goal}
  <p class="big num" aria-hidden="true">{week}<small>/ {goal}</small></p>
  <p class="small muted" aria-hidden="true">{TB.tileWeekShort(goal)}</p>
  <p class="sr-only" data-testid="tile-week">{TB.tileWeek(week, goal)}</p>
  <div class="seg" aria-hidden="true">
    {#each Array.from({ length: Math.min(goal, 14) }, (_, i) => i) as i (i)}<i class:on={i < week}></i>{/each}
  </div>
{:else}
  <p class="small muted">{TB.tileNoGoal}</p>
{/if}
{#if sum.count}
  <p class="small muted" data-testid="tile-today">{TB.tileToday(sum.minutes)}</p>
{/if}

<style>
  p { margin: 0; }
  .big { font-size: var(--fs-xl); margin: var(--space-2) 0 var(--space-1); }
  .seg { display: flex; gap: 4px; margin: var(--space-3) 0 var(--space-2); }
  .seg i { flex: 1; height: 6px; border-radius: 3px; background: var(--fill-strong); }
  .seg i.on { background: var(--accent); }
</style>
