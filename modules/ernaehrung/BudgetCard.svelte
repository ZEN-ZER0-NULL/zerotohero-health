<script lang="ts">
  // Kalorienbudget eines Tages mit Makros und Wochenschnitt (Plan: Bewertung über die Woche).
  import { TE } from './texte'
  import { fmt, type Nutrients } from './foods'
  import { weekStatus } from './plan'
  import { totals, type Entry } from './entries'
  import { currentBudget, exerciseFor } from './ziel.svelte'
  import { localDate } from '../../web/src/lib/dates'

  let { sum, date, entries }: { sum: Nutrients; date: string; entries: Entry[] } = $props()

  const b = $derived(currentBudget(date))
  const rest = $derived(b.ok ? b.budget - sum.kcal : 0)
  const week = $derived.by(() => {
    if (!b.ok || date !== localDate()) return null
    const days = new Map<string, Entry[]>()
    for (const e of entries) days.set(e.date, [...(days.get(e.date) || []), e])
    return weekStatus([...days].map(([d, list]) => ({ date: d, kcal: totals(list).kcal })), (d) => b.base + exerciseFor(d).bonus, date)
  })
  const bars = $derived(b.ok ? ([['protein', b.macros.protein], ['carbs', b.macros.carbs], ['fat', b.macros.fat], ['fiber', b.macros.fiber]] as const) : [])
  const pct = (v: number, goal: number) => (goal > 0 ? Math.min(100, (v / goal) * 100) : 0)
</script>

<section class="card stack budget" aria-label={TE.budgetTitle}>
  {#if b.ok}
    <div class="nums">
      <div><span class="lbl">{TE.budget}</span><strong data-testid="budget-kcal">{fmt(b.budget, 0)}</strong></div>
      <div><span class="lbl">{TE.eaten}</span><strong data-testid="day-kcal">{fmt(sum.kcal, 0)}</strong></div>
      <div><span class="lbl">{rest >= 0 ? TE.left : TE.over}</span><strong data-testid="left-kcal" class:over={rest < 0}>{fmt(Math.abs(rest), 0)}</strong></div>
    </div>
    <div class="track" role="progressbar" aria-label={TE.budgetTitle} aria-valuemin="0" aria-valuemax={b.budget} aria-valuenow={sum.kcal}>
      <div class="fill" style:width="{pct(sum.kcal, b.budget)}%"></div>
    </div>
    {#if b.exercise.bonus > 0}<p class="small" data-testid="budget-exercise">{TE.budgetExercise(fmt(b.exercise.bonus, 0), b.exercise.share, fmt(b.exercise.burned, 0))}</p>{/if}
    {#if b.fromCheck}<p class="small muted">{TE.budgetFromCheck}</p>{/if}
    {#each bars as [k, goal] (k)}
      <div class="macro">
        <div class="row"><span class="grow">{TE.macroShort[k]}</span><span class="val">{TE.macroGoal(fmt(sum[k], 0), fmt(goal, 0), 'g')}</span></div>
        <div class="track small-track" role="progressbar" aria-label={TE.macroShort[k]} aria-valuemin="0" aria-valuemax={goal} aria-valuenow={sum[k]}>
          <div class="fill" style:width="{pct(sum[k], goal)}%"></div>
        </div>
      </div>
    {/each}
    <p class="small muted">{TE.macroShort.sugar} {fmt(sum.sugar)} g · {TE.macroShort.salt} {fmt(sum.salt)} g</p>
    {#if week}
      <div class="week" aria-label={TE.weekTitle}>
        <strong>{TE.weekTitle}</strong>
        {#if week.trackedDays}
          <p class="small" data-testid="week-status">
            {TE.weekAverage(fmt(week.average, 0), week.trackedDays)}.
            {Math.abs(week.difference) < 50 ? TE.weekOnBudget : TE.weekDiff(fmt(Math.abs(week.difference), 0), week.difference < 0)}.
          </p>
          <p class="small muted">{TE.weekHint}</p>
        {:else}
          <p class="small muted">{TE.weekEmpty}</p>
        {/if}
      </div>
    {/if}
    {#each b.plan.warnings as w (w.code)}
      <p class="banner warn" role="status">
        {#if w.code === 'too_fast'}{TE.warnings.too_fast(fmt(w.maxPace, 2))}
        {:else if w.code === 'floor'}{TE.warnings.floor(fmt(w.floor, 0), fmt(w.pace, 2))}
        {:else if w.code === 'below_bmr'}{TE.warnings.below_bmr(fmt(w.bmr, 0))}
        {:else if w.code === 'no_deficit'}{TE.warnings.no_deficit} {TE.noDeficitBecause(b.safety.reasons.map((r) => TE.safetyReasons[r]).join(', '))}
        {:else}{TE.warnings.target_wrong_side}{/if}
      </p>
    {/each}
    {#if b.safety.diabetesNote}<p class="banner warn" role="note">{TE.diabetesNote}</p>{/if}
  {:else}
    <p><strong data-testid="day-kcal">{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.eaten.toLowerCase()}</p>
    <p class="small muted">{b.missing === 'weight' ? TE.budgetMissingWeight : TE.budgetMissingProfile}</p>
  {/if}
</section>

<style>
  .nums { display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; }
  .nums div { display: flex; flex-direction: column; }
  .lbl { font-size: .82rem; color: var(--fg-muted); }
  .nums strong { font-size: 1.5rem; font-variant-numeric: tabular-nums; }
  .over { color: var(--peach); }
  .track { height: 10px; border-radius: var(--radius-bar); background: var(--fill); overflow: hidden; }
  .small-track { height: 6px; margin-top: 4px; }
  .fill { height: 100%; border-radius: var(--radius-bar); background: var(--c-ernaehrung); }
  .macro { font-size: .9rem; }
  .val { font-variant-numeric: tabular-nums; color: var(--fg-2); }
  .week p { margin: 4px 0 0; }
  p { margin: 0; }
</style>
