<script lang="ts">
  // Lebensmittel ansehen: Nährwerte je 100, Quelle, Nutri-Score, eigene Fassung anlegen.
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { NUTRIENTS, fmt, isCatalog, type Food } from './foods'
  import { TE } from './texte'
  import NutriScore from './NutriScore.svelte'

  let { food, onedit, oncopy, ontrack, onclose }: { food: Food; onedit: () => void; oncopy: () => void; ontrack?: () => void; onclose: () => void } = $props()
</script>

<Sheet title={food.name} {onclose}>
  <div class="stack">
    <p class="small muted">
      {#if food.brand}{food.brand} · {/if}{TE.sourceLabel}: {TE.source[food.source] ?? food.source}
      {#if food.barcode} · {food.barcode}{/if}
    </p>
    {#if food.nutriscore}<p><NutriScore grade={food.nutriscore} /></p>{/if}
    <table class="nutr" aria-label={TE.per100(food.unit)}>
      <caption class="small muted">{TE.per100(food.unit)}</caption>
      <tbody>
        {#each NUTRIENTS as k (k)}
          <tr><th scope="row">{TE.nutrients[k]}</th><td>{fmt(food[k], k === 'kcal' ? 0 : 1)}</td></tr>
        {/each}
        {#if food.serving_g}
          <tr><th scope="row">{TE.serving}</th><td>{fmt(food.serving_g, 0)} {food.unit || 'g'}{food.serving_label ? ` (${food.serving_label})` : ''}</td></tr>
        {/if}
      </tbody>
    </table>
    {#if TE.citation[food.source]}<p class="small muted" data-testid="citation">{TE.citation[food.source]}</p>{/if}
    {#if ontrack}<button class="btn big" type="button" onclick={ontrack}>{TE.track}</button>{/if}
    {#if isCatalog(food)}
      <p class="small muted">{TE.makeCopyHint}</p>
      <button class="btn big secondary" type="button" onclick={oncopy}>{TE.makeCopy}</button>
    {:else}
      <button class="btn big secondary" type="button" onclick={onedit}>{TE.edit}</button>
    {/if}
  </div>
</Sheet>

<style>
  .nutr { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .nutr caption { text-align: left; margin-bottom: 6px; }
  .nutr th { text-align: left; font-weight: 400; color: var(--subtext1); padding: 8px 0; }
  .nutr td { text-align: right; padding: 8px 0; }
  .nutr tr + tr { border-top: 1px solid var(--surface0); }
</style>
