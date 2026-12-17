<script lang="ts">
  // Eigenes Lebensmittel anlegen oder bearbeiten, Werte je 100 g bzw. 100 ml (aus NutriFree).
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { createFood, deleteFood, updateFood } from './foods.svelte'
  import { ALLERGENS, NUTRIENTS, isValidBarcode, parseNumber, type Food, type Veg } from './foods'
  import { TE } from './texte'

  let {
    food = null,
    preset = {},
    onsaved,
    onclose,
  }: { food?: Food | null; preset?: Partial<Food>; onsaved?: (f: Food) => void; onclose: () => void } = $props()

  const src = untrack(() => ({ ...preset, ...(food || {}) })) as Partial<Food>
  let name = $state(src.name || '')
  let brand = $state(src.brand || '')
  let barcode = $state(src.barcode || '')
  let unit = $state<'g' | 'ml'>(src.unit === 'ml' ? 'ml' : 'g')
  let serving = $state(src.serving_g ? String(src.serving_g).replace('.', ',') : '')
  let values = $state<Record<string, string>>(Object.fromEntries(NUTRIENTS.map((k) => [k, src[k] ? String(src[k]).replace('.', ',') : ''])))
  let veg = $state<Veg>(src.veg || '')
  let allergens = $state<string[]>([...(src.allergens || [])])
  // leer gelassen = keine Angabe (nicht: „enthält nichts“)
  let allergensKnown = $state(Array.isArray(src.allergens))
  let error = $state('')

  const toggle = (id: string) => {
    allergensKnown = true
    allergens = allergens.includes(id) ? allergens.filter((a) => a !== id) : [...allergens, id]
  }

  async function save(e: SubmitEvent) {
    e.preventDefault()
    error = ''
    const data: Partial<Food> = {
      name: name.trim(),
      brand: brand.trim(),
      barcode: barcode.replace(/\D/g, ''),
      unit,
      serving_g: parseNumber(serving) || 0,
      veg,
      allergens: allergensKnown ? [...allergens] : null,
      based_on: src.based_on || '',
    }
    for (const k of NUTRIENTS) {
      const v = parseNumber(values[k])
      if (isNaN(v)) return void (error = TE.errNumber)
      if (k === 'kcal' ? v > 1000 : v > 100) return void (error = TE.errTooHigh)
      data[k] = v
    }
    if (!data.name) return void (error = TE.errName)
    if (data.barcode && !isValidBarcode(data.barcode)) return void (error = TE.errBarcode)
    const saved = food ? await updateFood(food, data) : await createFood(data)
    onsaved?.(saved)
    onclose()
  }

  async function remove() {
    if (food && window.confirm(TE.confirmDelete(food.name))) {
      await deleteFood(food)
      onclose()
    }
  }
</script>

<Sheet title={food ? TE.formEdit : TE.formNew} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    <label class="field"><span>{TE.name}</span><input type="text" maxlength="300" bind:value={name} /></label>
    <label class="field"><span>{TE.brand}</span><input type="text" maxlength="200" bind:value={brand} /></label>
    <label class="field"><span>{TE.barcode}</span><input inputmode="numeric" maxlength="14" bind:value={barcode} /></label>
    <fieldset class="group">
      <legend>{TE.valuesPer100}</legend>
      <div class="chips">
        <button type="button" class="chip" aria-pressed={unit === 'g'} onclick={() => (unit = 'g')}>{TE.grams}</button>
        <button type="button" class="chip" aria-pressed={unit === 'ml'} onclick={() => (unit = 'ml')}>{TE.milliliters}</button>
      </div>
    </fieldset>
    <div class="grid2">
      {#each NUTRIENTS as key (key)}
        <label class="field"><span>{TE.nutrients[key]}</span><input inputmode="decimal" maxlength="7" bind:value={values[key]} /></label>
      {/each}
      <label class="field"><span>{TE.servingIn(unit)}</span><input inputmode="decimal" maxlength="7" bind:value={serving} /></label>
    </div>
    <fieldset class="group">
      <legend>{TE.vegTitle}</legend>
      <div class="chips">
        {#each Object.entries(TE.veg) as [id, text] (id)}
          <button type="button" class="chip" aria-pressed={veg === id} onclick={() => (veg = id as Veg)}>{text}</button>
        {/each}
      </div>
    </fieldset>
    <fieldset class="group">
      <legend>{TE.allergensTitle}</legend>
      <div class="chips">
        {#each ALLERGENS as a (a.id)}
          <button type="button" class="chip" aria-pressed={allergens.includes(a.id)} onclick={() => toggle(a.id)}>{a.label}</button>
        {/each}
      </div>
      <label class="check"><input type="checkbox" bind:checked={allergensKnown} /> <span class="small">{TE.allergensComplete}</span></label>
    </fieldset>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit">{TE.save}</button>
    {#if food}<button class="btn big danger" type="button" onclick={remove}>{TE.delete}</button>{/if}
  </form>
</Sheet>

<style>
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  .check { display: flex; gap: 10px; align-items: center; min-height: 44px; margin-top: 6px; }
  .check input { width: 20px; height: 20px; accent-color: var(--c-ernaehrung); }
</style>
