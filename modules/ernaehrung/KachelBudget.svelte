<script lang="ts">
  // Kachel unter „Heute“: Budget, getrackt und übrig, mit Fortschrittsring.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt } from './foods'
  import { forDay, totals } from './entries'
  import { diary, loadDiary } from './entries.svelte'
  import { currentBudget, loadZiel } from './ziel.svelte'
  import { ringShare } from './ring'
  import { localDate } from '../../web/src/lib/dates'

  const sum = $derived(totals(forDay(diary.entries, localDate())))
  const b = $derived(currentBudget())
  const R = 50
  const C = 2 * Math.PI * R
  onMount(() => {
    void loadDiary()
    void loadZiel()
  })
</script>

{#if b.ok}
  {@const rest = b.budget - sum.kcal}
  {@const ring = ringShare(sum.kcal, b.budget)}
  <div class="budget">
    <div class="ring" class:over={ring.over}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={R} class="track" />
        <circle cx="60" cy="60" r={R} class="value" stroke-dasharray={C} stroke-dashoffset={C * (1 - ring.share)} />
      </svg>
      <p class="kcal"><strong>{fmt(Math.abs(rest), 0)}</strong> <span>{TE.kcal} {rest >= 0 ? TE.left.toLowerCase() : TE.over.toLowerCase()}</span></p>
    </div>
    <dl class="stats">
      <div><dt>{TE.eaten}</dt><dd>{fmt(sum.kcal, 0)}</dd></div>
      <div><dt>{TE.budget}</dt><dd>{fmt(b.budget, 0)}</dd></div>
    </dl>
  </div>
{:else if sum.kcal > 0}
  <p class="kcal plain"><strong>{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.eaten.toLowerCase()}</p>
{:else}
  <p class="small muted">{TE.nothingTracked}</p>
{/if}

<style>
  .budget { display: flex; align-items: center; gap: var(--space-5); }
  .ring { position: relative; width: 128px; height: 128px; flex: none; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .ring circle { fill: none; stroke-width: 11; stroke-linecap: round; }
  .track { stroke: var(--fill); }
  .value { stroke: var(--accent, var(--primary)); transition: stroke-dashoffset .4s ease; }
  .over .value { stroke: var(--peach); }
  .kcal { margin: 0; }
  .ring .kcal { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1.1; }
  .kcal strong { font-size: var(--fs-xl); font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
  .ring .kcal span { font-size: var(--fs-xs); color: var(--fg-muted); }
  .stats { flex: 1; margin: 0; display: grid; gap: var(--space-2); }
  .stats div { display: flex; justify-content: space-between; align-items: baseline; font-size: var(--fs-sm); }
  .stats dt { color: var(--fg-muted); }
  .stats dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
