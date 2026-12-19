<script lang="ts">
  // Eigenes Lebensmittel anlegen oder bearbeiten (aus NutriFree). Werte lassen sich je Portion oder
  // je 100 g/ml eintragen; gespeichert wird immer je 100, damit Suche, Einträge und Katalog gleich rechnen.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { createFood, deleteFood, updateFood } from './foods.svelte'
  import { ALLERGENS, NUTRIENTS, fmt, isValidBarcode, parseNumber, per100FromPortion, round, type Food, type Veg } from './foods'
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
  // Neues Lebensmittel ohne Werte: je Portion (z. B. eigenes Rezept). Vorhandene Werte stehen je 100.
  let basis = $state<'portion' | '100'>(NUTRIENTS.some((k) => src[k]) || untrack(() => !!food) ? '100' : 'portion')

  const servingNum = $derived(parseNumber(serving))
  const numbers = () => Object.fromEntries(NUTRIENTS.map((k) => [k, parseNumber(values[k])]))
  const per100Kcal = $derived(basis === 'portion' && servingNum > 0 ? per100FromPortion({ kcal: parseNumber(values.kcal) || 0 }, servingNum).kcal : null)

  /** Umschalten rechnet eingetragene Werte mit um, solange die Portionsgröße bekannt ist. */
  function setBasis(next: 'portion' | '100') {
    if (next === basis) return
    if (servingNum > 0) {
      const factor = next === 'portion' ? servingNum / 100 : 100 / servingNum
      for (const k of NUTRIENTS) {
        const v = parseNumber(values[k])
        if (values[k].trim() && !isNaN(v)) values[k] = String(round(v * factor, 2)).replace('.', ',')
      }
    }
    basis = next
  }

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
    const raw = numbers()
    if (NUTRIENTS.some((k) => isNaN(raw[k])) || isNaN(servingNum)) return void (error = TE.errNumber)
    if (basis === 'portion' && !(servingNum > 0)) return void (error = TE.errPortion)
    const per100 = basis === 'portion' ? per100FromPortion(raw, servingNum) : raw
    for (const k of NUTRIENTS) {
      if (k === 'kcal' ? per100[k] > 1000 : per100[k] > 100) return void (error = TE.errTooHigh)
      data[k] = per100[k]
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
      <legend>{TE.unitTitle}</legend>
      <div class="chips">
        <button type="button" class="chip" aria-pressed={unit === 'g'} onclick={() => (unit = 'g')}>{TE.grams}</button>
        <button type="button" class="chip" aria-pressed={unit === 'ml'} onclick={() => (unit = 'ml')}>{TE.milliliters}</button>
      </div>
    </fieldset>
    <fieldset class="group">
      <legend>{TE.valuesBasis}</legend>
      <div class="chips">
        <button type="button" class="chip" aria-pressed={basis === 'portion'} onclick={() => setBasis('portion')}>{TE.basisPortion}</button>
        <button type="button" class="chip" aria-pressed={basis === '100'} onclick={() => setBasis('100')}>{TE.basis100(unit)}</button>
      </div>
      {#if basis === 'portion'}<p class="small muted hint">{TE.basisHint}</p>{/if}
    </fieldset>
    {#if basis === 'portion'}
      <label class="field"><span>{TE.portionSize(unit)}</span><input inputmode="decimal" maxlength="7" bind:value={serving} /></label>
    {/if}
    <div class="grid2">
      {#each NUTRIENTS as key (key)}
        <label class="field"><span>{TE.nutrients[key]}</span><input inputmode="decimal" maxlength="7" bind:value={values[key]} /></label>
      {/each}
      {#if basis === '100'}
        <label class="field"><span>{TE.servingIn(unit)}</span><input inputmode="decimal" maxlength="7" bind:value={serving} /></label>
      {/if}
    </div>
    {#if per100Kcal !== null && values.kcal.trim()}
      <p class="small muted" aria-live="polite" data-testid="per100-kcal">{TE.per100Result(unit, fmt(per100Kcal))}</p>
    {/if}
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
  .hint { margin: 8px 0 0; }
  .check { display: flex; gap: 10px; align-items: center; min-height: 44px; margin-top: 6px; }
  .check input { width: 20px; height: 20px; accent-color: var(--c-ernaehrung); }
</style>
