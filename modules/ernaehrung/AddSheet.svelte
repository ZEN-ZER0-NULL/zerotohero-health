<script lang="ts">
  // Zu einer Mahlzeit hinzufügen: suchen, Favoriten, Zuletzt, Barcode, eigenes Lebensmittel, Schnelleintrag.
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { TE } from './texte'
  import { fmt, parseNumber, type Food } from './foods'
  import { quickEntry, type Meal } from './entries'
  import { addEntry, favoriteFoods, recentFoods } from './entries.svelte'
  import FoodSearch from './FoodSearch.svelte'
  import Topf from './Topf.svelte'
  import { foods } from './foods.svelte'
  import { isRecipe } from './recipe'

  let {
    meal,
    date,
    onpick,
    onscan,
    onbarcode,
    onnewfood,
    onrecipe,
    onclose,
  }: {
    meal: Meal
    date: string
    onpick: (f: Food) => void
    onscan: () => void
    onbarcode: (code: string) => void
    onnewfood: (name: string) => void
    onrecipe: (name: string) => void
    onclose: () => void
  } = $props()

  let query = $state('')
  let quickName = $state('')
  let quickKcal = $state('')
  let error = $state('')
  const favs = $derived(favoriteFoods())
  const recipes = $derived(foods.own.filter((f) => isRecipe(f)))
  const recent = $derived(recentFoods().filter((f) => !favs.some((x) => x.id === f.id) && !isRecipe(f)))

  async function addQuick(e: SubmitEvent) {
    e.preventDefault()
    const kcal = parseNumber(quickKcal)
    if (!(kcal > 0) || kcal > 100000) return void (error = TE.errKcal)
    await addEntry(quickEntry(quickName || TE.quickNameDefault, kcal, meal, date))
    onclose()
  }
</script>

{#snippet foodList(title: string, list: Food[])}
  {#if list.length}
    <section aria-label={title}>
      <h3>{title}</h3>
      <ul class="list">
        {#each list as f (f.id)}
          <li>
            <button class="item" type="button" onclick={() => onpick(f)}>
              {#if isRecipe(f)}<Topf />{/if}
              <span class="grow">
                <span class="title">{f.name}</span>
                {#if f.brand}<span class="sub">{f.brand}</span>{/if}
              </span>
              <span class="val">{fmt(f.kcal, 0)} {TE.kcal}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{/snippet}

<Sheet title={TE.addTitle(TE.meals[meal])} {onclose}>
  <div class="stack">
    <FoodSearch bind:query {onpick} {onbarcode} />
    <div class="row">
      <button class="btn secondary grow" type="button" onclick={onscan}>{TE.scan}</button>
      <button class="btn secondary grow" type="button" onclick={() => onnewfood(query.trim())}>{TE.newFood}</button>
    </div>
    <button class="btn cook" type="button" onclick={() => onrecipe(query.trim())}><Topf /> {TE.newRecipe}</button>
    {#if !query.trim()}
      {@render foodList(TE.myRecipes, recipes)}
      {@render foodList(TE.favorites, favs)}
      {@render foodList(TE.recent, recent)}
    {/if}
    <form class="stack quick" onsubmit={addQuick} novalidate aria-label={TE.quick}>
      <h3>{TE.quick}</h3>
      <p class="small muted">{TE.quickHint}</p>
      <div class="grid2">
        <label class="field"><span>{TE.quickName}</span><input type="text" maxlength="300" bind:value={quickName} /></label>
        <label class="field"><span>{TE.quickKcal}</span><input inputmode="decimal" maxlength="6" bind:value={quickKcal} /></label>
      </div>
      {#if error}<p class="banner error" role="alert">{error}</p>{/if}
      <button class="btn secondary" type="submit">{TE.add}</button>
    </form>
  </div>
</Sheet>

<style>
  h3 { margin: 0 0 4px; font-size: 1rem; }
  .cook { gap: 8px; background: color-mix(in srgb, var(--c-ernaehrung) 16%, var(--fill)); color: var(--fg); border-color: color-mix(in srgb, var(--c-ernaehrung) 60%, transparent); }
  .quick { border-top: 1px solid var(--line); padding-top: 14px; }
</style>
