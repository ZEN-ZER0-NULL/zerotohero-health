<script lang="ts">
  // Wochenbericht (Mo–So) aus Kennzahlen: beschreibend, nicht wertend (Regel 8).
  import { active } from '../lib/modules.svelte'
  import { reportLines } from '../lib/registry'
  import { coreMetrics } from '../lib/coremetrics.svelte'
  import { reportValue, weightWeek } from '../lib/report'
  import { addDays, shortDate } from '../lib/dates'
  import { T } from '../lib/texte'

  let { start }: { start: string } = $props()

  const fmt = (v: number, digits = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const weight = $derived(weightWeek(coreMetrics.points['core.gewicht_kg'] ?? [], start))
  const lines = $derived(
    reportLines(active().mods).map(({ module, accent, line }) => {
      const r = reportValue(line, coreMetrics.points[line.key] ?? [], line.goalKey ? (coreMetrics.points[line.goalKey] ?? []) : [], start)
      let text: string
      if (r.value === null) text = T.reportNone
      else {
        const v = fmt(r.value) + (line.unit ? ` ${line.unit}` : '')
        text = r.goal ? T.reportOf(fmt(r.value), fmt(r.goal)) : v
      }
      return { id: module + line.key + line.agg, accent, label: line.label, text }
    }),
  )
</script>

<div class="stack">
  <p class="small muted" data-testid="report-week">{T.reportWeek(shortDate(start), shortDate(addDays(start, 6)))}</p>
  <dl>
    <div class="line" style="--accent: var(--primary)">
      <dt>{T.reportWeight}</dt>
      <dd data-testid="report-weight">
        {weight.avg === null ? T.reportNone : `${fmt(weight.avg, 1)} kg`}{#if weight.change !== null}<span class="small muted"> · {T.reportWeightChange((weight.change > 0 ? '+' : '') + fmt(weight.change, 1))}</span>{/if}
      </dd>
    </div>
    {#each lines as l (l.id)}
      <div class="line" style={`--accent: var(--${l.accent})`}>
        <dt>{l.label}</dt>
        <dd>{l.text}</dd>
      </div>
    {/each}
  </dl>
  <p class="small muted">{T.reportHint}</p>
</div>

<style>
  dl { margin: 0; }
  .line { display: flex; gap: 10px; justify-content: space-between; padding: 8px 0 8px 10px; border-left: 3px solid var(--accent); margin-bottom: 6px; }
  dt { color: var(--fg-muted); }
  dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
  p { margin: 0; }
</style>
