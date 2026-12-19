<script lang="ts">
  // Lob-Moment: kleine Karte über der Navigationsleiste, verschwindet nach ein paar Sekunden von selbst.
  import { T } from '../../web/src/lib/texte'
  import { dismiss, lob } from './lob.svelte'
  import Topf from './Topf.svelte'

  $effect(() => {
    if (!lob.text) return
    void lob.n
    const t = setTimeout(dismiss, 5000)
    return () => clearTimeout(t)
  })
</script>

<div class="lob-wrap" role="status" aria-live="polite">
  {#if lob.text}
    {#key lob.n}
      <div class="lob" data-testid="lob">
        <span class="pot"><Topf size={26} /></span>
        <span class="grow">
          <strong>{lob.text}</strong>
          {#if lob.streak}<span class="streak" data-testid="lob-streak">{lob.streak}</span>{/if}
        </span>
        <button type="button" class="close" aria-label={T.sheetClose} onclick={dismiss}>✕</button>
      </div>
    {/key}
  {/if}
</div>

<style>
  .lob-wrap { position: fixed; left: 0; right: 0; bottom: calc(var(--tabbar-h) + 12px + env(safe-area-inset-bottom, 0px)); display: flex; justify-content: center; pointer-events: none; z-index: 40; padding: 0 12px; }
  .lob {
    pointer-events: auto; display: flex; align-items: center; gap: 12px; width: 100%; max-width: 616px;
    padding: 12px 8px 12px 14px; border-radius: var(--radius); background: var(--surface-solid);
    border: 1px solid color-mix(in srgb, var(--c-ernaehrung) 55%, transparent); box-shadow: var(--shadow);
    animation: pop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  .pot { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--radius-pill); background: color-mix(in srgb, var(--c-ernaehrung) 18%, transparent); animation: wiggle 0.8s ease-in-out 0.2s; }
  .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  strong { font-size: var(--fs-lg); }
  .streak { color: var(--c-streak); font-size: var(--fs-sm); font-weight: 600; }
  .close { min-width: 44px; min-height: 44px; background: none; border: 0; color: var(--fg-muted); font: inherit; cursor: pointer; border-radius: var(--radius-sm); }
  @keyframes pop { from { transform: translateY(16px) scale(0.92); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }
  @media (prefers-reduced-motion: reduce) { .lob, .pot { animation: none; } }
</style>
