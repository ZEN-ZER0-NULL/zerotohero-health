<script lang="ts">
  // Seite des Moduls Ernährung. Schritt 2: Lebensmittel suchen, scannen und anlegen.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt, isCatalog, isValidBarcode, type Food } from './foods'
  import { foods, loadOwnFoods, lookupBarcode, searchFoods } from './foods.svelte'
  import FoodDetails from './FoodDetails.svelte'
  import FoodForm from './FoodForm.svelte'
  import Scanner from './Scanner.svelte'

  let query = $state('')
  let results = $state<Food[]>([])
  let searched = $state(false)
  let offline = $state(false)
  let message = $state('')
  let busy = $state(false)

  let details = $state<Food | null>(null)
  let form = $state<{ food: Food | null; preset: Partial<Food> } | null>(null)
  let scanning = $state(false)

  let timer: ReturnType<typeof setTimeout> | undefined
  let seq = 0

  onMount(() => {
    void loadOwnFoods()
    return () => clearTimeout(timer)
  })

  function oninput() {
    clearTimeout(timer)
    timer = setTimeout(() => void run(), 250)
  }

  async function run() {
    const q = query.trim()
    message = ''
    if (q.length < 2) {
      results = []
      searched = false
      return
    }
    // Nur Ziffern: als Barcode nachschlagen
    if (isValidBarcode(q)) return void (await byBarcode(q))
    const my = ++seq
    busy = true
    try {
      const res = await searchFoods(q)
      if (my !== seq) return
      results = res.items
      offline = res.offline
      searched = true
    } catch {
      if (my === seq) message = TE.scanError
    } finally {
      if (my === seq) busy = false
    }
  }

  async function byBarcode(code: string) {
    scanning = false
    message = ''
    busy = true
    try {
      const food = await lookupBarcode(code)
      if (food) details = food
      else {
        message = TE.scanNotFound(code)
        form = { food: null, preset: { barcode: code } }
      }
    } catch {
      message = TE.scanError
    } finally {
      busy = false
    }
  }

  function copy(f: Food) {
    details = null
    const { id, user, source, ...rest } = f
    void user
    void source
    form = { food: null, preset: { ...rest, based_on: id } }
  }

  function edit(f: Food) {
    details = null
    form = { food: f, preset: {} }
  }

  const sub = (f: Food) => [f.brand, isCatalog(f) ? '' : TE.own].filter(Boolean).join(' · ')
</script>

<h1>{TE.pageTitle}</h1>

<section class="card stack" aria-labelledby="ern-suche">
  <h2 id="ern-suche">{TE.foods}</h2>
  <label class="field">
    <span>{TE.search}</span>
    <input type="search" autocomplete="off" enterkeyhint="search" bind:value={query} {oninput} />
  </label>
  <div class="row">
    <button class="btn secondary grow" type="button" onclick={() => (scanning = true)}>{TE.scan}</button>
    <button class="btn secondary grow" type="button" onclick={() => (form = { food: null, preset: { name: query.trim() } })}>{TE.newFood}</button>
  </div>
  {#if message}<p class="banner warn" role="status">{message}</p>{/if}
  {#if offline}<p class="small muted" role="status">{TE.searchOffline}</p>{/if}
  {#if results.length}
    <ul class="list" aria-label={TE.foods} aria-busy={busy}>
      {#each results as f (f.id)}
        <li>
          <button class="item" type="button" onclick={() => (details = f)}>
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
</section>

<section class="card stack" aria-labelledby="ern-meine">
  <h2 id="ern-meine">{TE.myFoods}</h2>
  <p class="small muted">{TE.myFoodsHint}</p>
  {#if foods.own.length}
    <ul class="list">
      {#each foods.own as f (f.id)}
        <li>
          <button class="item" type="button" onclick={() => (details = f)}>
            <span class="grow">
              <span class="title">{f.name}</span>
              {#if f.brand}<span class="sub">{f.brand}</span>{/if}
            </span>
            <span class="val">{fmt(f.kcal, 0)} {TE.kcal}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="small muted">{TE.noOwnFoods}</p>
  {/if}
</section>

<p class="small muted">{TE.comingSoon}</p>

{#if details}
  {@const d = details}
  <FoodDetails food={d} onedit={() => edit(d)} oncopy={() => copy(d)} onclose={() => (details = null)} />
{/if}
{#if form}
  <FoodForm food={form.food} preset={form.preset} onsaved={() => void run()} onclose={() => (form = null)} />
{/if}
{#if scanning}
  <Scanner ondetect={(code) => void byBarcode(code)} onclose={() => (scanning = false)} />
{/if}
