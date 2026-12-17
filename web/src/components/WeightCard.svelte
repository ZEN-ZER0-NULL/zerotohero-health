<script lang="ts">
  import { weights, saveWeight, deleteWeight, loadWeights, afterSync } from '../lib/weights.svelte'
  import { parseWeight, weeklyAverages, weeklyChange } from '../lib/weights'
  import { localDate, shortDate } from '../lib/dates'
  import { syncState } from '../lib/sync.svelte'
  import { T } from '../lib/texte'
  import WeightChart from './WeightChart.svelte'

  let input = $state('')
  let error = $state('')
  const today = $derived(weights.list.find((w) => w.date === localDate()))
  const lastAvg = $derived(weeklyAverages(weights.list).at(-1))
  const change = $derived(weeklyChange(weights.list))
  const fmt = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  $effect(() => {
    void loadWeights()
  })
  // nach jedem Abgleich den lokalen Stand neu lesen
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    const v = parseWeight(input)
    if (v === null) {
      error = T.weightInvalid
      return
    }
    error = ''
    await saveWeight(v)
    input = ''
  }
</script>

<section class="card stack" aria-label={T.progress} id="gewicht">
  <h2>{T.progress}</h2>
  <form class="row" onsubmit={submit}>
    <label class="field grow">
      <span>{T.weightInput}</span>
      <input inputmode="decimal" autocomplete="off" placeholder={today ? fmt(today.weight_kg) : ''} bind:value={input} />
    </label>
    <button class="btn" type="submit">{today ? T.weightUpdate : T.weightSave}</button>
  </form>
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}

  {#if weights.list.length === 0}
    <p class="muted" data-testid="weight-empty">{T.weightEmpty}</p>
  {:else}
    {#if today}<p data-testid="weight-today">{T.weightToday(fmt(today.weight_kg))}</p>{/if}
    {#if lastAvg}
      <p class="small muted" data-testid="week-avg">
        {T.weekAvg}: {fmt(lastAvg.avg)} kg{#if change !== null}{' · '}{T.weekChange((change > 0 ? '+' : change < 0 ? '−' : '±') + fmt(Math.abs(change)))}{/if}
      </p>
    {/if}
    <WeightChart list={weights.list} />
    <h3>{T.weightHistory}</h3>
    <ul class="list" aria-label={T.weightHistory}>
      {#each weights.list.slice(-7).reverse() as w (w.id)}
        <li class="row item">
          <span class="grow title">{shortDate(w.date)}</span>
          <span class="val">{fmt(w.weight_kg)} kg</span>
          <button class="btn small ghost" aria-label={T.weightDelete(shortDate(w.date))} onclick={() => deleteWeight(w.id)}>✕</button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
