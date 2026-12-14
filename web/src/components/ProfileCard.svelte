<script lang="ts">
  import { profile, saveProfile } from '../lib/profile.svelte'
  import { draftFrom, readDraft } from '../lib/profile'
  import { offered } from '../lib/modules.svelte'
  import { T } from '../lib/texte'
  import ProfileFields from './ProfileFields.svelte'

  let draft = $state(draftFrom(profile.current))
  let errors = $state<Record<string, string>>({})
  let saved = $state(false)
  const mods = $derived(offered())
  const chosen = $derived(profile.current?.modules ?? [])

  async function save(e: SubmitEvent) {
    e.preventDefault()
    const r = readDraft(draft)
    errors = r.errors
    saved = false
    if (Object.keys(errors).length) return
    await saveProfile(r.value)
    saved = true
  }

  async function toggle(id: string) {
    await saveProfile({ modules: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] })
  }
</script>

<section class="card stack" aria-label={T.myModules}>
  <h2>{T.myModules}</h2>
  {#if mods.length === 0}
    <p class="muted">{T.noModulesOffered}</p>
  {:else}
    <ul class="list">
      {#each mods as m (m.id)}
        {@const on = chosen.includes(m.id)}
        <li class="row item">
          <span class="dot" style:background="var(--{m.accent})"></span>
          <span class="grow title">{m.name}</span>
          <button class="chip" aria-pressed={on} aria-label="{m.name}: {on ? T.moduleOn : T.moduleOff}" onclick={() => toggle(m.id)}>
            {on ? T.moduleOn : T.moduleOff}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<form class="card stack" aria-label={T.profile} onsubmit={save} novalidate>
  <h2>{T.profile}</h2>
  <ProfileFields bind:draft {errors} part="all" />
  {#if saved}<p class="small muted" role="status">{T.profileSaved}</p>{/if}
  <button class="btn big" type="submit">{T.profileSave}</button>
  <button class="btn big ghost" type="button" onclick={() => (profile.redo = true)}>{T.setupAgain}</button>
</form>

<style>
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
</style>
