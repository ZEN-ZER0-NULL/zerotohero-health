<script lang="ts">
  // Menge und Mahlzeit wählen (neuer Eintrag) oder einen Eintrag bearbeiten.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { fmt, parseNumber, scale, NUTRIENTS, type Food } from './foods'
  import { MEALS, entryFromFood, type Entry, type Meal } from './entries'
  import { addEntry, foodById, isFavorite, removeEntry, toggleFavorite, updateEntry } from './entries.svelte'
  import { TE } from './texte'
  import NutriScore from './NutriScore.svelte'
  import Topf from './Topf.svelte'
  import { isRecipe } from './recipe'
  import { cheer } from './lob.svelte'

  let {
    food: givenFood = null,
    entry = null,
    meal: givenMeal = 'breakfast',
    date,
    onsaved,
    onclose,
  }: { food?: Food | null; entry?: Entry | null; meal?: Meal; date: string; onsaved?: () => void; onclose: () => void } = $props()

  const food = untrack(() => givenFood || (entry?.food ? foodById(entry.food) : undefined) || null)
  const quick = untrack(() => !!entry && !entry.food)
  let meal = $state<Meal>(untrack(() => entry?.meal || givenMeal))
  const recipe = untrack(() => isRecipe(food))
  // Gericht: Portion wiegen, deshalb ohne Vorgabe (außer eine Portionsgröße ist gespeichert)
  let amountText = $state(untrack(() => String(entry ? entry.amount || '' : food?.serving_g || (recipe ? '' : 100)).replace('.', ',')))
  let homemade = $state(untrack(() => (entry ? !!entry.homemade : recipe)))
  let kcalText = $state(untrack(() => (quick && entry ? String(entry.kcal) : '')))
  let nameText = $state(untrack(() => (quick && entry ? entry.name : '')))
  let error = $state('')

  const unit = $derived(food?.unit === 'ml' ? 'ml' : entry?.unit || 'g')
  const amount = $derived(parseNumber(amountText))
  const preview = $derived(food && amount > 0 ? scale(food, amount) : null)

  async function save(e: SubmitEvent) {
    e.preventDefault()
    error = ''
    if (quick) {
      const kcal = parseNumber(kcalText)
      if (!(kcal > 0)) return void (error = TE.errKcal)
      await updateEntry(entry!, { meal, homemade, kcal: Math.round(kcal), name: nameText.trim() || TE.quickNameDefault })
    } else {
      if (!(amount > 0) || amount > 100000) return void (error = TE.errAmount)
      if (entry) {
        // ohne Lebensmittel (gelöscht): Werte im Verhältnis zur Menge anpassen
        const values = food ? scale(food, amount) : Object.fromEntries(NUTRIENTS.map((n) => [n, entry.amount ? (entry[n] * amount) / entry.amount : entry[n]]))
        await updateEntry(entry, { meal, amount, homemade, ...values })
      } else if (food) {
        await addEntry({ ...entryFromFood(food, amount, meal, date), homemade }, food)
      }
    }
    // Lob, wenn Selbstgekochtes neu dazukommt (nicht bei jeder Korrektur)
    if (homemade && !entry?.homemade) cheer()
    onsaved?.()
    onclose()
  }

  async function remove() {
    if (entry) await removeEntry(entry)
    onclose()
  }

</script>

<Sheet title={entry ? TE.entryEdit : food?.name || TE.entryEdit} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    {#if entry}<p class="name">{entry.name}</p>{/if}
    {#if food}
      {@const fav = isFavorite(food.id)}
      <button type="button" class="btn small ghost star" aria-pressed={fav} onclick={() => toggleFavorite(food)}>{fav ? TE.favoriteOn : TE.favoriteOff}</button>
      <p class="small muted">
        {food.brand ? `${food.brand} · ` : ''}{TE.per100(food.unit)}: {fmt(food.kcal, 0)} {TE.kcal}
        {#if food.nutriscore}<NutriScore grade={food.nutriscore} />{/if}
      </p>
    {/if}

    {#if recipe && !entry}<p class="small muted">{TE.recipePortionHint}</p>{/if}
    {#if recipe && !food?.recipe?.cooked_g}<p class="banner warn">{TE.recipeNotWeighed}</p>{/if}

    {#if quick}
      <label class="field"><span>{TE.quickName}</span><input type="text" maxlength="300" bind:value={nameText} /></label>
      <label class="field"><span>{TE.quickKcal}</span><input inputmode="decimal" maxlength="6" bind:value={kcalText} /></label>
    {:else}
      <label class="field">
        <span>{TE.amountIn(unit)}</span>
        <input inputmode="decimal" enterkeyhint="done" maxlength="7" bind:value={amountText} />
      </label>
      <div class="chips" role="group" aria-label={TE.amountChips}>
        {#if food?.serving_g}
          <button type="button" class="chip" onclick={() => (amountText = String(food.serving_g).replace('.', ','))}>
            {TE.portion(food.serving_label || `${fmt(food.serving_g)} ${unit}`)}
          </button>
        {/if}
        {#each [50, 100, 150, 200, 250] as g (g)}
          <button type="button" class="chip" aria-pressed={amount === g} onclick={() => (amountText = String(g))}>{g} {unit}</button>
        {/each}
      </div>
      {#if preview}
        <p class="preview" aria-live="polite">
          <strong data-testid="preview-kcal">{fmt(preview.kcal, 0)} {TE.kcal}</strong>
          <span class="small muted">{TE.macroShort.protein} {fmt(preview.protein)} g · {TE.macroShort.carbs} {fmt(preview.carbs)} g · {TE.macroShort.fat} {fmt(preview.fat)} g</span>
        </p>
      {/if}
    {/if}

    <fieldset class="group">
      <legend>{TE.mealTitle}</legend>
      <div class="chips">
        {#each MEALS as m (m)}
          <button type="button" class="chip" aria-pressed={meal === m} onclick={() => (meal = m)}>{TE.meals[m]}</button>
        {/each}
      </div>
    </fieldset>

    <label class="check"><input type="checkbox" bind:checked={homemade} data-testid="homemade" /> <Topf /> {TE.homemadeToggle}</label>

    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit">{entry ? TE.save : TE.saveEntry}</button>
    {#if entry}<button class="btn big danger" type="button" onclick={remove}>{TE.deleteEntry}</button>{/if}
  </form>
</Sheet>

<style>
  .name { font-weight: 650; margin: 0; }
  .star { align-self: flex-start; }
  .star[aria-pressed='true'] { color: var(--yellow); border-color: color-mix(in srgb, var(--yellow) 50%, transparent); }
  .preview { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 14px; border-radius: var(--radius-sm); background: var(--fill); }
  .preview strong { font-size: 1.3rem; }
  .check { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .check input { width: 22px; height: 22px; accent-color: var(--c-ernaehrung); }
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
</style>
