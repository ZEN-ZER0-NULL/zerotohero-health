<script lang="ts">
  // Kachel unter „Heute“: Budget, getrackt und übrig, mit Balken.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt } from './foods'
  import { forDay, totals } from './entries'
  import { diary, loadDiary } from './entries.svelte'
  import { currentBudget, loadZiel } from './ziel.svelte'
  import { budgetShare } from './anteil'
  import { localDate } from '../../web/src/lib/dates'

  const sum = $derived(totals(forDay(diary.entries, localDate())))
  const b = $derived(currentBudget())
  onMount(() => {
    void loadDiary()
    void loadZiel()
  })
</script>

{#if b.ok}
  {@const rest = b.budget - sum.kcal}
  {@const bar = budgetShare(sum.kcal, b.budget)}
  <p class="kcal"><strong>{fmt(Math.abs(rest), 0)}</strong> {TE.kcal} {rest >= 0 ? TE.left.toLowerCase() : TE.over.toLowerCase()}</p>
  <div class="track" class:over={bar.over} aria-hidden="true"><div class="fill" style:width="{bar.share * 100}%"></div></div>
  <dl class="stats">
    <div><dt>{TE.eaten}</dt><dd>{fmt(sum.kcal, 0)}</dd></div>
    <div><dt>{TE.budget}</dt><dd>{fmt(b.budget, 0)}</dd></div>
  </dl>
{:else if sum.kcal > 0}
  <p class="kcal"><strong>{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.eaten.toLowerCase()}</p>
{:else}
  <p class="small muted">{TE.nothingTracked}</p>
{/if}

<style>
  .kcal { margin: var(--space-2) 0 var(--space-3); font-weight: 600; color: var(--fg-2); }
  .kcal strong { font-size: var(--fs-hero); font-weight: 800; color: var(--fg); font-variant-numeric: tabular-nums; letter-spacing: -.05em; line-height: .95; margin-right: 6px; }
  .track { height: 8px; background: var(--fill-strong); border-radius: var(--radius-bar); overflow: hidden; }
  .fill { height: 100%; background: var(--accent, var(--primary)); transition: width .4s ease; }
  .over .fill { background: var(--peach); }
  .stats { margin: var(--space-3) 0 0; display: flex; justify-content: space-between; gap: var(--space-4); }
  .stats div { display: flex; gap: var(--space-2); align-items: baseline; font-size: var(--fs-sm); }
  .stats dt { color: var(--fg-muted); }
  .stats dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
