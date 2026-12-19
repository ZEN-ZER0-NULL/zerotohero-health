<script lang="ts">
  // Selbst gekochtes Gericht anlegen oder bearbeiten (Entscheidung 45): Zutaten roh mit Menge,
  // nach dem Kochen das Gewicht des fertigen Gerichts. Gespeichert wird ein eigenes Lebensmittel
  // mit Werten je 100 g des fertigen Gerichts; die Zutaten liegen im Feld recipe.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { createFood, deleteFood, lookupBarcode, updateFood } from './foods.svelte'
  import { NUTRIENTS, fmt, parseNumber, type Food } from './foods'
  import { MAX_ITEMS, itemFromFood, rawWeight, recipeAllergens, recipePer100, recipeTotals, recipeVeg, type RecipeItem } from './recipe'
  import { TE } from './texte'
  import FoodSearch from './FoodSearch.svelte'
  import Topf from './Topf.svelte'

  let {
    food = null,
    preset = {},
    track = false,
    onsaved,
    onclose,
  }: { food?: Food | null; preset?: Partial<Food>; track?: boolean; onsaved?: (f: Food) => void; onclose: () => void } = $props()

  const src = untrack(() => ({ ...preset, ...(food || {}) })) as Partial<Food>
  let name = $state(src.name || '')
  let items = $state<RecipeItem[]>(untrack(() => (src.recipe?.items || []).map((i) => ({ ...i }))))
  let amounts = $state<string[]>(untrack(() => (src.recipe?.items || []).map((i) => String(i.amount).replace('.', ','))))
  let cooked = $state(untrack(() => (src.recipe?.cooked_g ? String(src.recipe.cooked_g).replace('.', ',') : '')))
  let query = $state('')
  let error = $state('')
  let inputs: HTMLInputElement[] = $state([])
  let search = $state<ReturnType<typeof FoodSearch>>()

  /** Zutaten mit den Mengen aus den Eingabefeldern (ungültige Mengen zählen als 0). */
  const current = $derived(items.map((it, i) => ({ ...it, amount: Math.max(0, parseNumber(amounts[i] ?? '') || 0) })))
  const cookedNum = $derived(parseNumber(cooked))
  const totals = $derived(recipeTotals(current))
  const raw = $derived(rawWeight(current))
  const per100 = $derived(recipePer100({ items: current, cooked_g: cookedNum > 0 ? cookedNum : 0 }))

  function add(f: Food) {
    if (items.length >= MAX_ITEMS) return void (error = TE.errRecipeTooMany)
    error = ''
    const amount = f.serving_g || 100
    items.push(itemFromFood(f, amount))
    amounts.push(String(amount).replace('.', ','))
    query = ''
    void search?.run()
    // Menge gleich anpassen können
    setTimeout(() => inputs[items.length - 1]?.select())
  }

  /** Barcode im Suchfeld: Produkt nachschlagen und als Zutat übernehmen. */
  async function byBarcode(code: string) {
    try {
      const f = await lookupBarcode(code)
      if (f) add(f)
      else error = TE.scanNotFound(code)
    } catch {
      error = TE.scanError
    }
  }

  function remove(i: number) {
    items.splice(i, 1)
    amounts.splice(i, 1)
  }

  async function save(e: SubmitEvent) {
    e.preventDefault()
    // Enter im Suchfeld der Zutaten sucht nur, es speichert nicht
    if (document.activeElement?.getAttribute('type') === 'search') return
    error = ''
    if (!name.trim()) return void (error = TE.errName)
    if (!items.length) return void (error = TE.errRecipeItems)
    if (amounts.some((a) => !(parseNumber(a) > 0) || parseNumber(a) > 100000)) return void (error = TE.errRecipeAmount)
    if (isNaN(cookedNum) || cookedNum > 100000) return void (error = TE.errCooked)
    for (const k of NUTRIENTS) if (k === 'kcal' ? per100[k] > 1000 : per100[k] > 100) return void (error = TE.errTooHigh)
    const recipe = { items: current, cooked_g: cookedNum > 0 ? cookedNum : 0 }
    const data: Partial<Food> = {
      name: name.trim(),
      brand: '',
      unit: 'g',
      serving_g: src.serving_g || 0,
      veg: recipeVeg(current),
      allergens: recipeAllergens(current),
      based_on: '',
      recipe,
      ...per100,
    }
    const saved = food ? await updateFood(food, data) : await createFood(data)
    onsaved?.(saved)
    onclose()
  }

  async function removeRecipe() {
    if (food && window.confirm(TE.confirmDelete(food.name))) {
      await deleteFood(food)
      onclose()
    }
  }
</script>

<Sheet title={food ? TE.recipeEdit : TE.recipeNew} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    <p class="small muted intro"><Topf />{TE.recipeIntro}</p>
    <label class="field"><span>{TE.recipeName}</span><input type="text" maxlength="300" bind:value={name} /></label>

    <section class="stack" aria-labelledby="rezept-zutaten">
      <h3 id="rezept-zutaten">{TE.recipeIngredients}</h3>
      <FoodSearch bind:this={search} bind:query onpick={add} onbarcode={byBarcode} />
      {#if items.length}
        <ul class="list" data-testid="recipe-items">
          {#each items as it, i (i + it.food + it.name)}
            {@const amt = current[i]?.amount || 0}
            <li class="ing">
              <span class="grow">
                <span class="title">{it.name}</span>
                <span class="sub">{fmt((it.kcal * amt) / 100, 0)} {TE.kcal}</span>
              </span>
              <label class="amt">
                <span class="sr-only">{TE.recipeAmount(it.name, it.unit)}</span>
                <input bind:this={inputs[i]} inputmode="decimal" maxlength="7" bind:value={amounts[i]} />
                <span aria-hidden="true">{it.unit}</span>
              </label>
              <button type="button" class="btn icon ghost" aria-label={TE.recipeRemove(it.name)} onclick={() => remove(i)}>✕</button>
            </li>
          {/each}
        </ul>
        <p class="small muted" data-testid="recipe-raw">{TE.recipeRaw(fmt(raw, 0), fmt(totals.kcal, 0))}</p>
      {:else}
        <p class="small muted">{TE.recipeNoItems}</p>
      {/if}
    </section>

    <label class="field">
      <span>{TE.recipeCooked}</span>
      <input inputmode="decimal" maxlength="7" bind:value={cooked} placeholder={raw ? fmt(raw, 0) : ''} data-testid="recipe-cooked" />
    </label>
    <p class="small muted hint">{TE.recipeCookedHint}</p>

    {#if items.length}
      <p class="result" aria-live="polite">
        <strong data-testid="recipe-per100">{TE.recipeResult(fmt(per100.kcal, 0))}</strong>
        <span class="small muted">{TE.macroShort.protein} {fmt(per100.protein)} g · {TE.macroShort.carbs} {fmt(per100.carbs)} g · {TE.macroShort.fat} {fmt(per100.fat)} g</span>
        {#if !(cookedNum > 0)}<span class="small muted">{TE.recipeNotWeighed}</span>{/if}
      </p>
    {/if}

    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit">{track ? TE.recipeSaveAndTrack : TE.save}</button>
    {#if food}<button class="btn big danger" type="button" onclick={removeRecipe}>{TE.delete}</button>{/if}
  </form>
</Sheet>

<style>
  h3 { margin: 0; font-size: 1rem; }
  .intro { display: flex; gap: 10px; align-items: flex-start; margin: 0; }
  .hint { margin: -6px 0 0; }
  .ing { display: flex; align-items: center; gap: 8px; padding: 8px 0; min-height: var(--touch); }
  .ing .grow { flex: 1; min-width: 0; }
  .ing .title { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ing .sub { display: block; font-size: .82rem; color: var(--fg-muted); }
  .amt { display: flex; align-items: center; gap: 6px; color: var(--fg-muted); }
  .amt input { width: 5.5em; min-height: 44px; text-align: right; }
  .result { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 14px; border-radius: var(--radius-sm); background: var(--fill); }
  .result strong { font-size: 1.15rem; }
</style>
