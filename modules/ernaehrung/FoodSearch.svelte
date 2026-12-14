<script lang="ts">
  // Suchfeld mit Trefferliste über Katalog und eigene Lebensmittel. Ziffernfolgen gelten als Barcode.
  import { onDestroy } from 'svelte'
  import { TE } from './texte'
  import { fmt, isCatalog, isValidBarcode, type Food } from './foods'
  import { searchFoods } from './foods.svelte'

  let { onpick, onbarcode, query = $bindable('') }: { onpick: (f: Food) => void; onbarcode: (code: string) => void; query?: string } = $props()

  let results = $state<Food[]>([])
  let searched = $state(false)
  let offline = $state(false)
  let failed = $state(false)
  let busy = $state(false)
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

  const sub = (f: Food) => [f.brand, isCatalog(f) ? '' : TE.own].filter(Boolean).join(' · ')
</script>

<label class="field">
  <span>{TE.search}</span>
  <input type="search" autocomplete="off" enterkeyhint="search" bind:value={query} {oninput} />
</label>
{#if failed}<p class="banner warn" role="status">{TE.scanError}</p>{/if}
{#if offline}<p class="small muted" role="status">{TE.searchOffline}</p>{/if}
{#if results.length}
  <ul class="list" aria-label={TE.foods} aria-busy={busy}>
    {#each results as f (f.id)}
      <li>
        <button class="item" type="button" onclick={() => onpick(f)}>
          <span class="grow">
            <span class="title">{f.name}</span>
            {#if sub(f)}<span class="sub">{sub(f)}</span>{/if}
          </span>
          <span class="val">{fmt(f.kcal, 0)} {TE.kcal}</span>
        </button>
      </li>
    {/each}
  </ul>
{:else if searched && !busy}
  <p class="small muted" role="status">{TE.noResults}</p>
{:else if !query.trim()}
  <p class="small muted">{TE.searchHint}</p>
{/if}
