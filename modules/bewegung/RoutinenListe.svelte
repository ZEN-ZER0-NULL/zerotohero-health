<script lang="ts">
  // Eigene Abläufe: starten, bearbeiten, kopieren.
  import { copyRoutine, routinen, type Routine } from './routinen.svelte'
  import { expand, plannedSeconds } from './timer'
  import { TB } from './texte'

  let { onstart, onedit, onnew }: { onstart: (r: Routine) => void; onedit: (r: Routine) => void; onnew: () => void } = $props()
  const minutes = (r: Routine) => Math.round(plannedSeconds(expand(r.items)) / 60)
</script>

<div class="stack">
  {#if routinen.list.length}
    <ul class="list" aria-label={TB.routinesTitle}>
      {#each routinen.list as r (r.id)}
        <li class="row line">
          <button class="item grow" type="button" onclick={() => onedit(r)}>
            <span class="grow">
              <span class="title">{r.name}</span>
              <span class="small muted">{TB.routineLine(r.items.length, minutes(r))}</span>
            </span>
          </button>
          <button class="btn secondary" type="button" onclick={() => copyRoutine(r, TB.copyName(r.name))}>{TB.copy}</button>
          <button class="btn" type="button" onclick={() => onstart(r)}>{TB.start}</button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="muted">{TB.noRoutines}</p>
  {/if}
  <button class="btn secondary" type="button" onclick={onnew}>{TB.newRoutine}</button>
</div>

<style>
  .line { border-bottom: 1px solid var(--surface0); }
  .item { border: 0; }
  .title { display: block; }
  p { margin: 0; }
</style>
