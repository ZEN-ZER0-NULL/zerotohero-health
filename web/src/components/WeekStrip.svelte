<script lang="ts">
  // Wochenleiste unter „Heute“: an welchen Tagen dieser Woche etwas getrackt wurde.
  // Gerechnet aus den Streak-Kennzahlen der genutzten Module (Regel 3: nur über Kennzahlen).
  import { active } from '../lib/modules.svelte'
  import { streakDefs } from '../lib/registry'
  import { readCoreMetric } from '../lib/metrics.svelte'
  import { syncState } from '../lib/sync.svelte'
  import { localDate } from '../lib/dates'
  import { weekStrip } from '../lib/woche'
  import { T } from '../lib/texte'

  const keys = $derived([...new Set(streakDefs(active().mods).map((d) => d.streak.key))])
  let dates = $state(new Set<string>())

  async function load(refresh: boolean) {
    const out = new Set<string>()
    for (const k of keys) for (const p of await readCoreMetric(k, { refresh })) out.add(p.date)
    dates = out
  }
  $effect(() => {
    void keys
    void load(false).then(() => load(true))
  })
  $effect(() => {
    if (!syncState.syncing) void load(false)
  })

  const days = $derived(weekStrip(localDate(), dates))
</script>

{#if keys.length}
  <ol class="week" aria-label={T.weekStrip} data-testid="week-strip">
    {#each days as d (d.date)}
      <li class:done={d.done} class:today={d.today} class:future={d.future} aria-label={T.weekStripDay(d.label, d.done)}>
        <span aria-hidden="true">{d.label}</span><b></b>
      </li>
    {/each}
  </ol>
{/if}

<style>
  .week { list-style: none; margin: 0 2px var(--space-4); padding: 0; display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  li { text-align: center; font-size: var(--fs-xs); font-weight: 700; color: var(--fg-muted); }
  li.today { color: var(--fg); }
  b { display: block; height: 5px; margin-top: 6px; border-radius: 3px; background: var(--fill-strong); }
  li.future b { background: var(--fill); }
  li.done b { background: var(--brand); }
  li.today:not(.done) b { box-shadow: inset 0 0 0 1px var(--brand); }
</style>
