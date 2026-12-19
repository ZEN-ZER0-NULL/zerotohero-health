<script lang="ts">
  // Kochtopf-Abzeichen für Selbstgekochtes (Entscheidung 45). Mit label für Screenreader, sonst dekorativ.
  let { label = '', size = 18 }: { label?: string; size?: number } = $props()
</script>

<svg
  class="topf"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : 'true'}
>
  <path d="M8 5c0-1 1-1 1-2M12 5c0-1 1-1 1-2M16 5c0-1 1-1 1-2" />
  <path d="M2 10h20M4 10v7a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-7M10 7h4" />
</svg>

<style>
  .topf { color: var(--c-ernaehrung); flex: none; vertical-align: -3px; }
</style>
