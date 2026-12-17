<script lang="ts">
  import { parseDate } from '../lib/dates'
  import { weeklyAverages, type Weight } from '../lib/weights'
  import { addDays } from '../lib/dates'
  import { T } from '../lib/texte'

  let { list }: { list: Weight[] } = $props()

  const W = 320
  const H = 140
  const PAD = 24

  const view = $derived.by(() => {
    const pts = list.slice(-90)
    if (pts.length === 0) return null
    const t = (s: string) => parseDate(s).getTime()
    const t0 = t(pts[0].date)
    const t1 = Math.max(t(pts[pts.length - 1].date), t0 + 86_400_000)
    const vals = pts.map((p) => p.weight_kg)
    const lo = Math.floor(Math.min(...vals) - 1)
    const hi = Math.ceil(Math.max(...vals) + 1)
    const x = (s: string) => PAD + ((t(s) - t0) / (t1 - t0)) * (W - 2 * PAD)
    const y = (v: number) => H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD)
    // Wochenschnitt in der Wochenmitte (Donnerstag) zeichnen
    const avg = weeklyAverages(pts).map((a) => `${x(addDays(a.week, 3)).toFixed(1)},${y(a.avg).toFixed(1)}`)
    return { dots: pts.map((p) => ({ cx: x(p.date), cy: y(p.weight_kg) })), avg: avg.join(' '), lo, hi }
  })
</script>

{#if view}
  <svg viewBox="0 0 {W} {H}" role="img" aria-label={T.chartLabel} data-testid="weight-chart">
    <text x="4" y={PAD} class="axis">{view.hi}</text>
    <text x="4" y={H - PAD + 4} class="axis">{view.lo}</text>
    {#if view.avg.includes(' ')}<polyline points={view.avg} class="avg" />{/if}
    {#each view.dots as d, i (i)}<circle cx={d.cx} cy={d.cy} r="3" class="dot" />{/each}
  </svg>
{/if}

<style>
  svg { width: 100%; height: auto; display: block; margin: 8px 0; }
  .axis { fill: var(--fg-muted); font-size: 10px; }
  .dot { fill: var(--fg-faint); }
  .avg { fill: none; stroke: var(--primary); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
</style>
