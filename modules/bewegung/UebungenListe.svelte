<script lang="ts">
  // Übungen suchen: Katalog und eigene Übungen. Eigene lassen sich bearbeiten.
  import { activity, intensitiesOf, searchExercises, type Exercise, type Measure } from './katalog'
  import { allExercises } from './uebungen.svelte'
  import { TB } from './texte'

  let { onpick, onnew, only }: { onpick: (e: Exercise) => void; onnew?: (name: string) => void; only?: Measure } = $props()
  let query = $state('')
  const hits = $derived(searchExercises(allExercises().filter((e) => !only || e.measure === only), query))
  const met = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1 })
</script>

<div class="stack">
  <label class="field"><span>{TB.search}</span><input type="search" bind:value={query} autocomplete="off" /></label>
  {#if hits.length}
    <ul class="list" aria-label={TB.exercisesTitle}>
      {#each hits as e (e.id)}
        <li>
          <button class="item" type="button" onclick={() => onpick(e)}>
            <span class="grow">
              <span class="title">{e.name}{#if e.own}<span class="tag">{TB.own}</span>{/if}</span>
              <span class="small muted">{TB.measure[e.measure]} · {intensitiesOf(e).map((i) => TB.levelLine(TB.intensity[i], met(activity(e.levels[i])!.met))).join(' · ')}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="small muted">{TB.noResults}</p>
  {/if}
  {#if onnew}<button class="btn secondary" type="button" onclick={() => onnew(query.trim())}>{TB.ownExercise}</button>{/if}
  <p class="small muted" data-testid="met-citation">{TB.citation}</p>
</div>

<style>
  .list { list-style: none; margin: 0; padding: 0; max-height: 420px; overflow: auto; }
  .item { display: flex; width: 100%; text-align: left; gap: 10px; min-height: 56px; padding: 8px 4px; background: none; border: 0; border-bottom: 1px solid var(--line); color: inherit; font: inherit; cursor: pointer; }
  .title { display: block; }
  .tag { margin-left: 8px; font-size: .75rem; padding: 2px 8px; border-radius: var(--radius-sm); background: var(--fill); color: var(--green); }
  p { margin: 0; }
</style>
