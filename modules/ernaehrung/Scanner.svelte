<script lang="ts">
  // Barcode-Scan mit der Kamera (ZXing, läuft auf dem Gerät). Aus NutriFree.
  // Safari kennt die eingebaute BarcodeDetector-API nicht, deshalb ZXing.
  import { onMount } from 'svelte'
  import Sheet from '../../web/src/components/Sheet.svelte'
  import { TE } from './texte'

  let { ondetect, onclose }: { ondetect: (code: string) => void; onclose: () => void } = $props()

  let video = $state<HTMLVideoElement>()
  let error = $state('')
  let manual = $state('')
  let stop: (() => void) | null = null

  onMount(() => {
    let cancelled = false
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        error = TE.scanNoCamera
        return
      }
      try {
        const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
        const hints = new Map()
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E])
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 })
        const controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, video!, (result) => {
          if (result && !cancelled) {
            cancelled = true
            controls.stop()
            navigator.vibrate?.(40)
            ondetect(result.getText())
          }
        })
        stop = () => controls.stop()
        if (cancelled) controls.stop()
      } catch (err) {
        error = (err as { name?: string }).name === 'NotAllowedError' ? TE.scanDenied : TE.scanFailed
      }
    })()
    return () => {
      cancelled = true
      stop?.()
    }
  })

  function submit(e: SubmitEvent) {
    e.preventDefault()
    const code = manual.replace(/\D/g, '')
    if (code) ondetect(code)
  }
</script>

<Sheet title={TE.scanTitle} {onclose}>
  <div class="stack">
    {#if error}
      <p class="banner warn" role="status">{error}</p>
    {:else}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video bind:this={video} playsinline muted class="cam"></video>
    {/if}
    <form class="row" onsubmit={submit}>
      <label class="field grow">
        <span>{TE.scanManual}</span>
        <input inputmode="numeric" autocomplete="off" maxlength="14" bind:value={manual} />
      </label>
      <button class="btn" type="submit">{TE.scanSearch}</button>
    </form>
  </div>
</Sheet>

<style>
  .cam { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--radius-sm); background: var(--crust); }
  form.row { align-items: flex-end; }
</style>
