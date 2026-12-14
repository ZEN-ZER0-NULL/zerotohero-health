<script lang="ts">
  // Seite „Datenschutz“: welche Daten wo liegen, wer sie sieht, Export und Löschen, Betreiber.
  import { onMount } from 'svelte'
  import { getOperator, type Operator } from '../lib/admin'
  import { T } from '../lib/texte'

  let { onback }: { onback?: () => void } = $props()
  let operator = $state<Operator | null>(null)
  onMount(async () => {
    operator = await getOperator()
  })
</script>

<h1>{T.privacyTitle}</h1>
<section class="card stack" aria-label={T.privacyOperator}>
  <h2>{T.privacyOperator}</h2>
  {#if operator && (operator.name || operator.contact)}
    <p data-testid="privacy-operator">
      {#if operator.name}<strong>{operator.name}</strong>{/if}
      {#if operator.contact}<br />{operator.contact}{/if}
    </p>
  {:else}
    <p class="muted" data-testid="privacy-operator-none">{T.privacyOperatorNone}</p>
  {/if}
</section>
<section class="card stack" aria-label={T.privacyHintTitle}>
  <h2>{T.privacyHintTitle}</h2>
  {#each T.disclaimer as line (line)}<p>{line}</p>{/each}
</section>
{#each [[T.privacyWhere, T.privacyWhereItems], [T.privacyOutside, T.privacyOutsideItems], [T.privacyWho, T.privacyWhoItems]] as [title, items] (title)}
  <section class="card stack" aria-label={title as string}>
    <h2>{title}</h2>
    <ul>
      {#each items as item (item)}<li>{item}</li>{/each}
    </ul>
  </section>
{/each}
<section class="card stack" aria-label={T.privacyRights}>
  <h2>{T.privacyRights}</h2>
  <p>{T.privacyRightsText}</p>
</section>
{#if onback}<button class="btn big secondary" type="button" onclick={onback}>{T.privacyBack}</button>{/if}

<style>
  h2, p { margin: 0; }
  ul { margin: 0; padding-left: 1.2em; display: grid; gap: 8px; }
</style>
