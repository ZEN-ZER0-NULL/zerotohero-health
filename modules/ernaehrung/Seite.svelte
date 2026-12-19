<script lang="ts">
  // Seite des Moduls Ernährung: Tagebuch eines Tages (Ortszeit, Regel 12) und Lebensmittel.
  import { takeFocusDate } from '../../web/src/lib/nav.svelte'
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
  import RecipeForm from './RecipeForm.svelte'
  import Topf from './Topf.svelte'
  import Lob from './Lob.svelte'
  import { isRecipe } from './recipe'
  import FoodSearch from './FoodSearch.svelte'
  import Scanner from './Scanner.svelte'
  import AddSheet from './AddSheet.svelte'
  import EntrySheet from './EntrySheet.svelte'
  import BudgetCard from './BudgetCard.svelte'
  import PlanCheck from './PlanCheck.svelte'
  import Ziel from './Ziel.svelte'
  import WasserCard from './WasserCard.svelte'
  import FastenCard from './FastenCard.svelte'
  import { loadWasser, afterSync as wasserAfterSync } from './wasser.svelte'
  import { loadZiel, saveSettings, ziel, afterSync as zielAfterSync } from './ziel.svelte'
  import { getProfile } from '../../web/src/lib/profile.svelte'
  import { metricSourceActive } from '../../web/src/lib/metrics.svelte'
  import { DEFAULT_EXERCISE_SHARE, EXERCISE_SHARES, exerciseShare } from './plan'

  type View =
    | { kind: 'add'; meal: Meal }
    | { kind: 'entry'; food?: Food | null; entry?: Entry | null; meal: Meal }
    | { kind: 'details'; food: Food }
    | { kind: 'form'; food: Food | null; preset: Partial<Food>; meal?: Meal }
    | { kind: 'recipe'; food: Food | null; preset: Partial<Food>; meal?: Meal }
    | { kind: 'scan'; meal?: Meal }

  let view = $state<View | null>(null)
  // Tag aus dem Kalender des Kerns, sonst heute
  let date = $state(takeFocusDate() || localDate())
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
    void loadZiel()
    void loadWasser()
  })
  $effect(() => {
    if (!syncState.syncing) {
      void afterSync()
      void zielAfterSync()
      void wasserAfterSync()
    }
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

<BudgetCard {sum} {date} entries={diary.entries} />
{#if date === today}<PlanCheck />{/if}
{#if !ziel.settings?.water_off}
  <section class="card stack" aria-label={TE.waterTitle}>
    <h2>{TE.waterTitle}</h2>
    <WasserCard {date} />
  </section>
{/if}
{#if ziel.settings?.fasting && date === today}<FastenCard />{/if}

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
          <li class:cooked={e.homemade}>
            <button class="item" type="button" onclick={() => (view = { kind: 'entry', entry: e, meal: e.meal })}>
              {#if e.homemade}<span class="badge" data-testid="cooked-badge"><Topf label={TE.cooked} /></span>{/if}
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
  <button class="btn cook" type="button" onclick={() => (view = { kind: 'recipe', food: null, preset: { name: query.trim() } })}><Topf /> {TE.newRecipe}</button>
</section>

<section class="card stack" aria-labelledby="ern-ziel">
  <h2 id="ern-ziel">{TE.zielTitle}</h2>
  <Ziel goal={getProfile('ernaehrung')?.goal ?? ''} onsaved={() => {}} />
</section>

{#if metricSourceActive('bewegung.verbrauch_kcal')}
  <section class="card stack" aria-labelledby="ern-training">
    <h2 id="ern-training">{TE.exerciseTitle}</h2>
    <fieldset class="group">
      <legend>{TE.exerciseQuestion}</legend>
      <div class="chips">
        {#each EXERCISE_SHARES as n (n)}
          <button type="button" class="chip" aria-pressed={exerciseShare(ziel.settings?.exercise_share) === n} onclick={() => saveSettings({ exercise_share: String(n) })}>
            {TE.exerciseOption(n)}{n === DEFAULT_EXERCISE_SHARE ? ` (${TE.exerciseRecommended})` : ''}
          </button>
        {/each}
      </div>
    </fieldset>
    <p class="small muted">{TE.exerciseHint}</p>
  </section>
{/if}

<section class="card stack" aria-labelledby="ern-extras">
  <h2 id="ern-extras">{TE.extrasTitle}</h2>
  <label class="toggle"><input type="checkbox" checked={!ziel.settings?.water_off} onchange={(e) => saveSettings({ water_off: !e.currentTarget.checked })} /> {TE.waterToggle}</label>
  <label class="toggle"><input type="checkbox" checked={!!ziel.settings?.fasting} onchange={(e) => saveSettings({ fasting: e.currentTarget.checked })} /> {TE.fastToggle}</label>
</section>

<section class="card stack" aria-labelledby="ern-meine">
  <h2 id="ern-meine">{TE.myFoods}</h2>
  <p class="small muted">{TE.myFoodsHint}</p>
  {#if foods.own.length}
    <ul class="list">
      {#each foods.own as f (f.id)}
        <li>
          <button class="item" type="button" onclick={() => (view = { kind: 'details', food: f })}>
            {#if isRecipe(f)}<Topf label={TE.cooked} />{/if}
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
    onrecipe={(name) => (view = { kind: 'recipe', food: null, preset: { name }, meal })}
    onclose={() => (view = null)}
  />
{:else if view?.kind === 'entry'}
  <EntrySheet food={view.food} entry={view.entry} meal={view.meal} {date} onclose={() => (view = null)} />
{:else if view?.kind === 'details'}
  {@const d = view.food}
  <FoodDetails
    food={d}
    onedit={() => (view = isRecipe(d) ? { kind: 'recipe', food: d, preset: {} } : { kind: 'form', food: d, preset: {} })}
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
{:else if view?.kind === 'recipe'}
  {@const meal = view.meal}
  <RecipeForm
    food={view.food}
    preset={view.preset}
    track={!!meal}
    onsaved={(f) => {
      void search?.run()
      // beim Hinzufügen gleich die Portion eintragen
      if (meal) setTimeout(() => (view = { kind: 'entry', food: f, meal }))
    }}
    onclose={() => (view = null)}
  />
{:else if view?.kind === 'scan'}
  {@const meal = view.meal}
  <Scanner ondetect={(code) => byBarcode(code, meal)} onclose={() => (view = null)} />
{/if}

<Lob />

<style>
  .daynav { margin-bottom: var(--gap); }
  .center { text-align: center; margin: 0; }
  .wrap { flex-wrap: wrap; }
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .toggle { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .toggle input { width: 22px; height: 22px; accent-color: var(--c-ernaehrung); }
  /* Selbstgekochtes im Tagesprotokoll: Topf-Abzeichen und warmer Akzent links */
  li.cooked { position: relative; }
  li.cooked::before { content: ''; position: absolute; left: -10px; top: 10px; bottom: 10px; width: 3px; border-radius: var(--radius-bar); background: var(--c-ernaehrung); }
  .badge { display: grid; place-items: center; width: 32px; height: 32px; flex: none; border-radius: var(--radius-pill); background: color-mix(in srgb, var(--c-ernaehrung) 18%, transparent); }
  .cook { gap: 8px; background: color-mix(in srgb, var(--c-ernaehrung) 16%, var(--fill)); color: var(--fg); border-color: color-mix(in srgb, var(--c-ernaehrung) 60%, transparent); }
</style>
