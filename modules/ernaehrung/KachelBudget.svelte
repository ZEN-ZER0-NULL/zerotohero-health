<script lang="ts">
  // Kachel unter „Heute“: was heute getrackt ist. Das Budget kommt mit Bedarf und Ziel (Schritt 4).
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt } from './foods'
  import { forDay, totals } from './entries'
  import { diary, loadDiary } from './entries.svelte'
  import { localDate } from '../../web/src/lib/dates'

  const sum = $derived(totals(forDay(diary.entries, localDate())))
  onMount(() => void loadDiary())
</script>

{#if sum.kcal > 0}
  <p class="kcal"><strong>{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.dayTotal.toLowerCase()}</p>
  <p class="small muted">{TE.macroShort.protein} {fmt(sum.protein)} g · {TE.macroShort.carbs} {fmt(sum.carbs)} g · {TE.macroShort.fat} {fmt(sum.fat)} g</p>
{:else}
  <p class="small muted">{TE.nothingTracked}</p>
{/if}

<style>
  .kcal { margin: 0; }
  .kcal strong { font-size: 1.6rem; font-variant-numeric: tabular-nums; }
</style>
