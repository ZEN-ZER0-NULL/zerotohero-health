<script lang="ts">
  // Wasser eines Tages: Fortschritt zum Trinkziel, Schnellauswahl, Einträge.
  import { TE } from './texte'
  import { fmt, parseNumber } from './foods'
  import { GLASSES, waterGoal } from './wasser'
  import { drink, drinks, drunk, removeDrink } from './wasser.svelte'
  import { getProfile } from '../../web/src/lib/profile.svelte'

  let { date, compact = false }: { date: string; compact?: boolean } = $props()

  const p = $derived(getProfile('ernaehrung'))
  const goal = $derived(p?.sex ? waterGoal(p.sex, p.safety) : 0)
  const total = $derived(drunk(date))
  const list = $derived(drinks.list.filter((d) => d.date === date).sort((a, b) => (b.changed || 0) - (a.changed || 0)))
  let own = $state('')
  let error = $state('')

  async function addOwn(e: SubmitEvent) {
    e.preventDefault()
    const ml = parseNumber(own)
    if (!(ml >= 1 && ml <= 5000)) return void (error = TE.errMl)
    error = ''
    await drink(ml, date)
    own = ''
  }
  const time = (ms?: number) => (ms ? new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '')
</script>

<div class="stack water" class:compact>
  <p class="amount"><strong data-testid="water-ml">{fmt(total, 0)}</strong> {goal ? TE.waterOf('', fmt(goal, 0)).trim() : 'ml'}</p>
  {#if goal}
    <div class="track" role="progressbar" aria-label={TE.waterTitle} aria-valuemin="0" aria-valuemax={goal} aria-valuenow={total}>
      <div class="fill" style:width="{Math.min(100, (total / goal) * 100)}%"></div>
    </div>
  {/if}
  <div class="chips">
    {#each GLASSES as ml (ml)}
      <button type="button" class="chip" aria-label={TE.waterAddLabel(ml)} onclick={() => drink(ml, date)}>{TE.waterAdd(ml)}</button>
    {/each}
  </div>
  {#if !compact}
    <form class="row own" onsubmit={addOwn} novalidate>
      <label class="field grow"><span>{TE.waterOwn}</span><input inputmode="numeric" maxlength="4" bind:value={own} /></label>
      <button class="btn secondary" type="submit">{TE.waterOwnAdd}</button>
    </form>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    {#if list.length}
      <div class="chips">
        {#each list as d (d.id)}
          <button type="button" class="chip" aria-label={TE.waterRemove(fmt(d.ml, 0), time(d.changed))} onclick={() => removeDrink(d)}>{TE.waterChip(fmt(d.ml, 0))}</button>
        {/each}
      </div>
    {/if}
    <p class="small muted">{TE.waterGoalHint}</p>
  {/if}
</div>

<style>
  .amount { margin: 0; }
  .amount { color: var(--fg-2); font-weight: 600; font-size: var(--fs-sm); }
  .amount strong { font-size: var(--fs-xl); font-weight: 800; color: var(--fg); font-variant-numeric: tabular-nums; letter-spacing: -.04em; margin-right: 4px; }
  .compact .amount strong { display: block; margin: var(--space-2) 0 2px; }
  .compact .chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .compact .chip { padding: 0 4px; font-size: .8rem; white-space: nowrap; }
  .track { height: 8px; border-radius: var(--radius-bar); background: var(--fill); overflow: hidden; }
  .fill { height: 100%; border-radius: var(--radius-bar); background: var(--sky); }
  .own { align-items: flex-end; }
</style>
