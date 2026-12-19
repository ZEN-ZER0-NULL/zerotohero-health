<script lang="ts">
  // Suchfeld mit Trefferliste über Katalog und eigene Lebensmittel. Ziffernfolgen gelten als Barcode.
  import { onDestroy } from 'svelte'
  import { TE } from './texte'
  import { fit, fmt, isCatalog, isValidBarcode, type Food } from './foods'
  import { ziel } from './ziel.svelte'
  import { searchFoods, searchOff } from './foods.svelte'

  let { onpick, onbarcode, query = $bindable('') }: { onpick: (f: Food) => void; onbarcode: (code: string) => void; query?: string } = $props()

  let results = $state<Food[]>([])
  let searched = $state(false)
  let offline = $state(false)
  let failed = $state(false)
  let busy = $state(false)
  /** Suche bei Open Food Facts: '' | 'busy' | 'done' | Fehlermeldung */
  let offState = $state('')
  let offQuery = ''
  let onlyFitting = $state(true)
  const check = (f: Food) => fit(f, ziel.settings?.diet, ziel.settings?.avoid)
  const hasFilter = $derived(!!ziel.settings && ((!!ziel.settings.diet && ziel.settings.diet !== 'mixed') || !!ziel.settings.avoid?.length))
  const shown = $derived(hasFilter && onlyFitting ? results.filter((f) => !check(f).conflicts.length) : results)
  const hidden = $derived(results.length - shown.length)
  let timer: ReturnType<typeof setTimeout> | undefined
  let seq = 0
  onDestroy(() => clearTimeout(timer))

  function oninput() {
    clearTimeout(timer)
    timer = setTimeout(() => void run(), 250)
  }

  /** Suche neu ausführen (z. B. nach dem Speichern eines Lebensmittels). */
  export async function run() {
    const q = query.trim()
    failed = false
    if (q !== offQuery) offState = ''
    if (q.length < 2) {
      results = []
      searched = false
      return
    }
    if (isValidBarcode(q)) return onbarcode(q)
    const my = ++seq
    busy = true
    try {
      const res = await searchFoods(q)
      if (my !== seq) return
      results = res.items
      offline = res.offline
      searched = true
    } catch {
      if (my === seq) failed = true
    } finally {
      if (my === seq) busy = false
    }
  }

  async function runOff() {
    const q = query.trim()
    if (q.length < 2 || offState === 'busy') return
    const my = ++seq
    offQuery = q
    offState = 'busy'
    try {
      const items = await searchOff(q, results)
      if (my !== seq) return
      const before = results.length
      results = items
      searched = true
      offState = items.length > before ? 'done' : TE.offSearchNone
    } catch (err) {
      if (my === seq) offState = TE.offSearchError((err as { status?: number; message?: string }).status ? String((err as { message?: string }).message || '') : '')
    }
  }

  const sub = (f: Food) => [f.brand, isCatalog(f) ? '' : TE.own].filter(Boolean).join(' · ')
</script>

<label class="field">
  <span>{TE.search}</span>
  <input type="search" autocomplete="off" enterkeyhint="search" bind:value={query} {oninput} />
</label>
{#if failed}<p class="banner warn" role="status">{TE.searchError}</p>{/if}
{#if offline}<p class="small muted" role="status">{TE.searchOffline}</p>{/if}
{#if hasFilter && (hidden > 0 || !onlyFitting) && results.length}
  <label class="check"><input type="checkbox" bind:checked={onlyFitting} /> <span class="small">{TE.onlyFitting(hidden)}</span></label>
{/if}
{#if shown.length}
  <ul class="list" aria-label={TE.foods} aria-busy={busy}>
    {#each shown as f (f.id)}
      {@const c = hasFilter ? check(f) : null}
      <li>
        <button class="item" type="button" onclick={() => onpick(f)}>
          <span class="grow">
            <span class="title">{f.name}</span>
            {#if sub(f)}<span class="sub">{sub(f)}</span>{/if}
            {#if c?.conflicts.length}<span class="sub warn">{TE.fitConflict(c.conflicts.join(', '))}</span>{/if}
          </span>
          <span class="val">{fmt(f.kcal, 0)} {TE.kcal}</span>
        </button>
      </li>
    {/each}
  </ul>
{:else if searched && !busy && !results.length}
  <p class="small muted" role="status">{TE.noResults}</p>
{:else if !query.trim()}
  <p class="small muted">{TE.searchHint}</p>
{/if}
{#if searched && !offline && !failed && query.trim().length >= 2 && offState !== 'done'}
  {#if offState && offState !== 'busy'}<p class="small muted" role="status">{offState}</p>{/if}
  <button class="btn secondary" type="button" onclick={runOff} disabled={offState === 'busy'}>
    {offState === 'busy' ? TE.offSearchBusy : TE.offSearch}
  </button>
{/if}

<style>
  .check { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .check input { width: 20px; height: 20px; accent-color: var(--c-ernaehrung); }
  .warn { color: var(--peach); }
</style>
