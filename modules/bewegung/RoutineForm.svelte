<script lang="ts">
  // Ablauf anlegen oder bearbeiten: Übungen aus dem Katalog, Sätze, Wiederholungen oder Sekunden, Pausen.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import UebungenListe from './UebungenListe.svelte'
  import { activity, defaultIntensity, intensitiesOf, type Exercise, type Intensity } from './katalog'
  import { allExercises } from './uebungen.svelte'
  import { removeRoutine, saveRoutine, type Routine } from './routinen.svelte'
  import type { RoutineItem } from './timer'
  import { TB } from './texte'

  let { routine = null, onclose }: { routine?: Routine | null; onclose: () => void } = $props()

  const src = untrack(() => routine)
  let name = $state(src?.name ?? '')
  let items = $state<RoutineItem[]>(src ? src.items.map((i) => ({ ...i })) : [])
  let picking = $state(false)
  let error = $state('')

  const exerciseOf = (it: RoutineItem) => allExercises().find((x) => x.id === it.exercise) ?? null
  const levelsOf = (it: RoutineItem): Intensity[] => {
    const ex = exerciseOf(it)
    return ex ? intensitiesOf(ex) : [it.intensity]
  }

  function add(e: Exercise) {
    const intensity = defaultIntensity(e) ?? 'moderate'
    const timed = e.measure !== 'reps'
    items.push({
      exercise: e.id,
      name: e.name,
      code: e.levels[intensity] ?? '',
      intensity,
      measure: e.measure,
      sets: e.measure === 'duration' ? 1 : 3,
      ...(timed ? { seconds: e.measure === 'duration' ? 300 : 30 } : { reps: 10 }),
      rest: e.measure === 'duration' ? 0 : 30,
    })
    picking = false
  }

  function move(i: number, by: number) {
    const j = i + by
    if (j < 0 || j >= items.length) return
    ;[items[i], items[j]] = [items[j], items[i]]
  }

  const whole = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max

  async function save(ev: SubmitEvent) {
    ev.preventDefault()
    error = ''
    if (!name.trim()) return void (error = TB.errRoutineName)
    if (!items.length) return void (error = TB.errRoutineItems)
    const ok = items.every(
      (it) => whole(it.sets, 1, 20) && whole(it.rest, 0, 600) && (it.measure === 'reps' ? whole(it.reps, 1, 1000) : whole(it.seconds, 1, 3600)),
    )
    if (!ok) return void (error = TB.errRoutineValues)
    const clean = items.map((it) => {
      const ex = exerciseOf(it)
      const code = (ex && ex.levels[it.intensity]) || it.code
      const base = { exercise: it.exercise, name: it.name, code, intensity: it.intensity, measure: it.measure, sets: it.sets, rest: it.rest }
      return it.measure === 'reps' ? { ...base, reps: it.reps } : { ...base, seconds: it.seconds }
    })
    if (clean.some((it) => !activity(it.code))) return void (error = TB.errRoutineValues)
    await saveRoutine({ name: name.trim().slice(0, 80), items: clean }, src ?? undefined)
    onclose()
  }

  async function remove() {
    if (src && window.confirm(TB.confirmDeleteRoutine(src.name))) {
      await removeRoutine(src)
      onclose()
    }
  }
</script>

<Sheet title={src ? TB.routineEdit : TB.routineNew} {onclose}>
  {#if picking}
    <div class="stack">
      <p class="lead">{TB.pickExercise}</p>
      <UebungenListe onpick={add} />
    </div>
  {:else}
    <form class="stack" onsubmit={save} novalidate>
      <label class="field"><span>{TB.routineName}</span><input type="text" maxlength="80" bind:value={name} /></label>
      <h3>{TB.routineItems}</h3>
      {#if items.length}
        <ol class="items" aria-label={TB.routineItems}>
          {#each items as it, i (i + it.exercise)}
            <li class="stack item-card">
              <div class="row">
                <span class="grow lead">{it.name}</span>
                <button type="button" class="btn icon secondary" aria-label={TB.moveUp(it.name)} disabled={i === 0} onclick={() => move(i, -1)}>↑</button>
                <button type="button" class="btn icon secondary" aria-label={TB.moveDown(it.name)} disabled={i === items.length - 1} onclick={() => move(i, 1)}>↓</button>
                <button type="button" class="btn icon secondary" aria-label={TB.removeItem(it.name)} onclick={() => items.splice(i, 1)}>✕</button>
              </div>
              <div class="grid">
                <label class="field"><span>{TB.itemIntensity}</span>
                  <select bind:value={it.intensity}>
                    {#each levelsOf(it) as l (l)}<option value={l}>{TB.intensity[l]}</option>{/each}
                  </select>
                </label>
                <label class="field"><span>{TB.itemSets}</span><input type="number" inputmode="numeric" min="1" max="20" bind:value={it.sets} /></label>
                {#if it.measure === 'reps'}
                  <label class="field"><span>{TB.itemReps}</span><input type="number" inputmode="numeric" min="1" max="1000" bind:value={it.reps} /></label>
                {:else}
                  <label class="field"><span>{TB.itemSeconds}</span><input type="number" inputmode="numeric" min="1" max="3600" bind:value={it.seconds} /></label>
                {/if}
                <label class="field"><span>{TB.itemRest}</span><input type="number" inputmode="numeric" min="0" max="600" bind:value={it.rest} /></label>
              </div>
            </li>
          {/each}
        </ol>
      {:else}
        <p class="muted">{TB.routineEmpty}</p>
      {/if}
      <button class="btn secondary" type="button" onclick={() => (picking = true)}>{TB.addExercise}</button>
      {#if error}<p class="banner error" role="alert">{error}</p>{/if}
      <button class="btn big" type="submit">{TB.save}</button>
      {#if src}<button class="btn big secondary" type="button" onclick={remove}>{TB.delete}</button>{/if}
    </form>
  {/if}
</Sheet>

<style>
  .items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .item-card { border: 1px solid var(--line); border-radius: var(--radius-sm); padding: 10px; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .lead { font-weight: 600; }
  h3 { margin: 0; font-size: 1rem; }
  p { margin: 0; }
</style>
