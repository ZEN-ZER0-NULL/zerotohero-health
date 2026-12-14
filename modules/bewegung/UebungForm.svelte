<script lang="ts">
  // Eigene Übung anlegen oder bearbeiten. MET-Werte nur aus der Liste der Compendium-Aktivitäten.
  import { untrack } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { ACTIVITIES, INTENSITIES, type Exercise, type Intensity, type Levels, type Measure } from './katalog'
  import { removeUebung, saveUebung } from './uebungen.svelte'
  import { TB } from './texte'

  let { exercise = null, preset = '', onclose }: { exercise?: Exercise | null; preset?: string; onclose: () => void } = $props()

  const src = untrack(() => exercise)
  let name = $state(src?.name ?? untrack(() => preset))
  let measure = $state<Measure>(src?.measure ?? 'reps')
  let levels = $state<Record<Intensity, string>>({ light: src?.levels.light ?? '', moderate: src?.levels.moderate ?? '', vigorous: src?.levels.vigorous ?? '' })
  let error = $state('')

  async function save(e: SubmitEvent) {
    e.preventDefault()
    error = ''
    if (!name.trim()) return void (error = TB.errName)
    const chosen: Levels = Object.fromEntries(INTENSITIES.filter((i) => levels[i]).map((i) => [i, levels[i]]))
    if (!Object.keys(chosen).length) return void (error = TB.errLevels)
    await saveUebung({ name: name.trim().slice(0, 80), measure, levels: chosen }, src ?? undefined)
    onclose()
  }

  async function remove() {
    if (src && window.confirm(TB.confirmDelete(src.name))) {
      await removeUebung(src)
      onclose()
    }
  }
</script>

<Sheet title={src ? TB.formEdit : TB.formNew} {onclose}>
  <form class="stack" onsubmit={save} novalidate>
    <label class="field"><span>{TB.name}</span><input type="text" maxlength="80" bind:value={name} /></label>
    <fieldset class="group">
      <legend>{TB.measureQuestion}</legend>
      <div class="chips">
        {#each ['reps', 'hold', 'duration'] as const as m (m)}
          <button type="button" class="chip" aria-pressed={measure === m} onclick={() => (measure = m)}>{TB.measure[m]}</button>
        {/each}
      </div>
    </fieldset>
    <fieldset class="group stack">
      <legend>{TB.levelsQuestion}</legend>
      {#each INTENSITIES as i (i)}
        <label class="field">
          <span>{TB.levelLabel(TB.intensity[i])}</span>
          <select bind:value={levels[i]}>
            <option value="">{TB.levelNone}</option>
            {#each ACTIVITIES as a (a.code)}
              <option value={a.code}>{a.label} ({TB.metShort(a.met.toLocaleString('de-DE', { minimumFractionDigits: 1 }))})</option>
            {/each}
          </select>
        </label>
      {/each}
      <p class="small muted">{TB.levelsHint}</p>
    </fieldset>
    {#if error}<p class="banner error" role="alert">{error}</p>{/if}
    <button class="btn big" type="submit">{TB.save}</button>
    {#if src}<button class="btn big secondary" type="button" onclick={remove}>{TB.delete}</button>{/if}
  </form>
</Sheet>

<style>
  .group { border: 0; padding: 0; margin: 0; }
  .group legend { padding: 0; margin-bottom: 8px; font-weight: 600; }
  p { margin: 0; }
</style>
