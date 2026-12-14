<script lang="ts">
  // Seite des Moduls Ernährung: Tagebuch eines Tages (Ortszeit, Regel 12) und Lebensmittel.
  import { onMount } from 'svelte'
  import { TE } from './texte'
  import { fmt, type Food } from './foods'
  import { foods, loadOwnFoods, lookupBarcode } from './foods.svelte'
  import { MEALS, byMeal, forDay, totals, type Entry, type Meal } from './entries'
  import { afterSync, copyEntries, diary, loadDiary } from './entries.svelte'
  import { syncState } from '../../web/src/lib/sync.svelte'
  import { T } from '../../web/src/lib/texte'
  import { addDays, localDate, shortDate } from '../../web/src/lib/dates'
  import FoodDetails from './FoodDetails.svelte'
  import FoodForm from './FoodForm.svelte'
  import FoodSearch from './FoodSearch.svelte'
  import Scanner from './Scanner.svelte'
  import AddSheet from './AddSheet.svelte'
  import EntrySheet from './EntrySheet.svelte'

  type View =
    | { kind: 'add'; meal: Meal }
    | { kind: 'entry'; food?: Food | null; entry?: Entry | null; meal: Meal }
    | { kind: 'details'; food: Food }
    | { kind: 'form'; food: Food | null; preset: Partial<Food>; meal?: Meal }
    | { kind: 'scan'; meal?: Meal }

  let view = $state<View | null>(null)
  let date = $state(localDate())
  let message = $state('')
  let query = $state('')
  let search = $state<ReturnType<typeof FoodSearch>>()

  const today = $derived(localDate())
  const dayEntries = $derived(forDay(diary.entries, date))
  const meals = $derived(byMeal(dayEntries))
  const sum = $derived(totals(dayEntries))
  const yesterday = $derived(byMeal(forDay(diary.entries, addDays(date, -1))))

  onMount(() => {
    void loadOwnFoods()
    void loadDiary()
  })
  $effect(() => {
    if (!syncState.syncing) void afterSync()
  })

  async function byBarcode(code: string, meal?: Meal) {
    message = ''
    try {
      const food = await lookupBarcode(code)
      if (food) view = meal ? { kind: 'entry', food, meal } : { kind: 'details', food }
      else {
        message = TE.scanNotFound(code)
        view = { kind: 'form', food: null, preset: { barcode: code }, meal }
      }
    } catch {
      message = TE.scanError
      view = null
    }
  }

  function copyFood(f: Food) {
    const { id, user, source, ...rest } = f
    void user
    void source
    view = { kind: 'form', food: null, preset: { ...rest, based_on: id } }
  }

  async function toToday(list: Entry[], meal: Meal) {
    await copyEntries(list, today, meal)
    message = TE.copied
  }

  const kcalOf = (list: Entry[]) => fmt(totals(list).kcal, 0)
</script>

<h1>{TE.pageTitle}</h1>

<nav class="row daynav" aria-label={TE.day}>
  <button class="btn icon secondary" type="button" aria-label={TE.prevDay} onclick={() => (date = addDays(date, -1))}>‹</button>
  <h2 class="grow center" aria-live="polite">{date === today ? TE.today : shortDate(date)}</h2>
  <button class="btn icon secondary" type="button" aria-label={TE.nextDay} disabled={date >= today} onclick={() => (date = addDays(date, 1))}>›</button>
</nav>

<section class="card stack" aria-label={TE.dayTotal}>
  <p class="total"><strong data-testid="day-kcal">{fmt(sum.kcal, 0)}</strong> {TE.kcal} {TE.dayTotal.toLowerCase()}</p>
  <dl class="macros">
    {#each ['protein', 'carbs', 'fat', 'fiber', 'sugar', 'salt'] as const as k (k)}
      <div><dt>{TE.macroShort[k]}</dt><dd>{fmt(sum[k])} g</dd></div>
    {/each}
  </dl>
  <p class="small muted">{TE.budgetSoon}</p>
</section>

{#if message}<p class="banner warn" role="status">{message}<button type="button" aria-label={T.sheetClose} onclick={() => (message = '')}>✕</button></p>{/if}

{#each MEALS as m (m)}
  {@const list = meals[m]}
  <section class="card stack" aria-label={TE.meals[m]}>
    <div class="row">
      <h2 class="grow">{TE.meals[m]}</h2>
      {#if list.length}<span class="muted">{kcalOf(list)} {TE.kcal}</span>{/if}
    </div>
    {#if list.length}
      <ul class="list">
        {#each list as e (e.id)}
          <li>
            <button class="item" type="button" onclick={() => (view = { kind: 'entry', entry: e, meal: e.meal })}>
              <span class="grow">
                <span class="title">{e.name}</span>
                {#if e.amount}<span class="sub">{fmt(e.amount)} {e.unit || 'g'}</span>{/if}
              </span>
              <span class="val">{fmt(e.kcal, 0)} {TE.kcal}</span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="small muted">{TE.emptyMeal}</p>
    {/if}
    <div class="row wrap">
      <button class="btn small" type="button" aria-label={TE.addTo(TE.meals[m])} onclick={() => (view = { kind: 'add', meal: m })}>+ {TE.add}</button>
      {#if !list.length && yesterday[m].length}
        <button class="btn small secondary" type="button" aria-label={TE.likeYesterdayHint(TE.meals[m])} onclick={() => copyEntries(yesterday[m], date, m)}>{TE.likeYesterday}</button>
      {/if}
      {#if list.length && date !== today}
        <button class="btn small secondary" type="button" onclick={() => toToday(list, m)}>{TE.copyToToday}</button>
      {/if}
    </div>
  </section>
{/each}

<section class="card stack" aria-labelledby="ern-suche">
  <h2 id="ern-suche">{TE.foods}</h2>
  <FoodSearch bind:this={search} bind:query onpick={(food) => (view = { kind: 'details', food })} onbarcode={(c) => byBarcode(c)} />
  <div class="row">
    <button class="btn secondary grow" type="button" onclick={() => (view = { kind: 'scan' })}>{TE.scan}</button>
    <button class="btn secondary grow" type="button" onclick={() => (view = { kind: 'form', food: null, preset: { name: query.trim() } })}>{TE.newFood}</button>
  </div>
</section>

<section class="card stack" aria-labelledby="ern-meine">
  <h2 id="ern-meine">{TE.myFoods}</h2>
  <p class="small muted">{TE.myFoodsHint}</p>
  {#if foods.own.length}
    <ul class="list">
      {#each foods.own as f (f.id)}
        <li>
          <button class="item" type="button" onclick={() => (view = { kind: 'details', food: f })}>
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

{#if view?.kind === 'add'}
  {@const meal = view.meal}
  <AddSheet
    {meal}
    {date}
    onpick={(food) => (view = { kind: 'entry', food, meal })}
    onscan={() => (view = { kind: 'scan', meal })}
    onbarcode={(c) => byBarcode(c, meal)}
    onnewfood={(name) => (view = { kind: 'form', food: null, preset: { name }, meal })}
    onclose={() => (view = null)}
  />
{:else if view?.kind === 'entry'}
  <EntrySheet food={view.food} entry={view.entry} meal={view.meal} {date} onclose={() => (view = null)} />
{:else if view?.kind === 'details'}
  {@const d = view.food}
  <FoodDetails
    food={d}
    onedit={() => (view = { kind: 'form', food: d, preset: {} })}
    oncopy={() => copyFood(d)}
    ontrack={() => (view = { kind: 'entry', food: d, meal: 'snack' })}
    onclose={() => (view = null)}
  />
{:else if view?.kind === 'form'}
  {@const meal = view.meal}
  <FoodForm
    food={view.food}
    preset={view.preset}
    onsaved={(f) => {
      void search?.run()
      // beim Hinzufügen gleich die Menge wählen
      if (meal) setTimeout(() => (view = { kind: 'entry', food: f, meal }))
    }}
    onclose={() => (view = null)}
  />
{:else if view?.kind === 'scan'}
  {@const meal = view.meal}
  <Scanner ondetect={(code) => byBarcode(code, meal)} onclose={() => (view = null)} />
{/if}

<style>
  .daynav { margin-bottom: var(--gap); }
  .center { text-align: center; margin: 0; }
  .total { margin: 0; font-size: 1.05rem; }
  .total strong { font-size: 1.8rem; font-variant-numeric: tabular-nums; }
  .macros { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 12px; margin: 0; }
  .macros div { display: flex; flex-direction: column; }
  .macros dt { font-size: .82rem; color: var(--subtext0); }
  .macros dd { margin: 0; font-variant-numeric: tabular-nums; }
  .wrap { flex-wrap: wrap; }
</style>
