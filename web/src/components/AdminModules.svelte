<script lang="ts">
  import { installed, instance, setInstanceModule } from '../lib/modules.svelte'
  import { errorMessage } from '../lib/errors'
  import { T } from '../lib/texte'

  let error = $state('')
  let busy = $state('')

  async function toggle(id: string, on: boolean) {
    busy = id
    error = ''
    try {
      await setInstanceModule(id, on)
    } catch (err) {
      error = errorMessage(err)
    } finally {
      busy = ''
    }
  }
</script>

<section class="card stack" aria-label={T.instanceModules}>
  <h2>{T.instanceModules}</h2>
  {#if installed.length === 0}
    <p class="muted">{T.noModulesInstalled}</p>
  {:else}
    <p class="small muted">{T.instanceModulesHint}</p>
    <ul class="list">
      {#each installed as m (m.id)}
        {@const on = !instance.disabled.includes(m.id)}
        <li class="row item">
          <span class="dot" style:background="var(--{m.accent})"></span>
          <span class="grow title">{m.name}</span>
          <button
            class="chip"
            aria-pressed={on}
            aria-label="{m.name}: {on ? T.moduleOn : T.moduleOff}"
            disabled={busy === m.id}
            onclick={() => toggle(m.id, !on)}
          >
            {on ? T.moduleOn : T.moduleOff}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  {#if error}<p class="banner error" role="alert">{error}</p>{/if}
</section>

<style>
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
</style>
