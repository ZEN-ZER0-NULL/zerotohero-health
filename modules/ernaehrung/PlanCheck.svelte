<script lang="ts">
  // Plan-Check alle 14 Tage: Vorschlag für ein neues Kalorienziel, die Person entscheidet.
  import { TE } from './texte'
  import { fmt } from './foods'
  import { daysBetween } from './plan'
  import { answerReview, currentBudget, dueReview } from './ziel.svelte'
  import { diary } from './entries.svelte'
  import { localDate } from '../../web/src/lib/dates'

  const review = $derived(dueReview(diary.entries))
  const b = $derived(currentBudget())
  const weeks = $derived(review ? Math.max(2, Math.round(daysBetween(review.since, localDate()) / 7)) : 0)
</script>

{#if review}
  {@const a = review.adjustment}
  <section class="card stack check" aria-label={TE.checkTitle(weeks)}>
    <h2>{TE.checkTitle(weeks)}</h2>
    {#if a}
      <p>
        {TE.checkObserved(fmt(Math.abs(a.observed), 2), a.observed >= 0)}
        {#if a.planned}{TE.checkPlanned(fmt(Math.abs(a.planned), 2))}{/if}
        {#if a.estimatedTdee}{TE.checkTdee(fmt(a.estimatedTdee, 0))}{/if}
      </p>
      {#if a.change !== 0 && b.ok}
        <p data-testid="plan-suggestion">{TE.checkSuggestion(fmt(a.kcal, 0), fmt(b.base, 0), `${a.change > 0 ? '+' : '−'}${fmt(Math.abs(a.change), 0)}`)}</p>
        <p class="small muted">{TE.checkBasis[a.basis]} {TE.checkLimits}</p>
        <div class="row">
          <button class="btn secondary grow" type="button" onclick={() => answerReview(null)}>{TE.checkKeep}</button>
          <button class="btn grow" type="button" onclick={() => answerReview(a.kcal)}>{TE.checkAccept}</button>
        </div>
      {:else}
        <p>{TE.checkOnPlan}</p>
        <button class="btn secondary big" type="button" onclick={() => answerReview(null)}>{TE.checkOk}</button>
      {/if}
    {:else}
      <p class="muted">{TE.checkNoData(review.weights)}</p>
      <button class="btn secondary big" type="button" onclick={() => answerReview(null)}>{TE.checkLater}</button>
    {/if}
  </section>
{/if}

<style>
  .check { border-color: color-mix(in srgb, var(--c-ernaehrung) 50%, var(--line)); }
  .check p { margin: 0; }
</style>
