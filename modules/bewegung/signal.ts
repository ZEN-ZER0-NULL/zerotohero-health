// Signale für die Stoppuhr, nur mit Mitteln des Browsers (Regel 6): kurzer Piepton über Web Audio
// (keine Tondatei) und Bildschirm an über die Wake Lock API, wo der Browser sie anbietet.

let ctx: AudioContext | null = null

/** Kurzer Piepton (880 Hz, 0,15 s). Ohne Web Audio passiert nichts. */
export function beep(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.16)
  } catch {
    // Ton ist nur eine Hilfe
  }
}

/** Kleiner Akkord nach oben (C–E–G–C) für den Anfeuer-Moment, dazu kurz vibrieren, wo möglich. */
export function chime(): void {
  try {
    navigator.vibrate?.([60, 40, 60, 40, 120])
  } catch {
    // Vibration ist nur eine Hilfe
  }
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = ctx!.currentTime + i * 0.09
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'triangle'
      osc.frequency.value = f
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t)
      osc.stop(t + 0.36)
    })
  } catch {
    // Ton ist nur eine Hilfe
  }
}

type Sentinel = { release: () => Promise<void> }
let lock: Sentinel | null = null

/** Bildschirm anlassen, solange der Timer läuft. Muss nach Rückkehr in den Tab neu angefragt werden. */
export async function keepAwake(on: boolean): Promise<void> {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock
    if (on && wl && !lock && document.visibilityState === 'visible') lock = await wl.request('screen')
    if (!on && lock) {
      await lock.release()
      lock = null
    }
  } catch {
    lock = null
  }
}

/** Nach Rückkehr in den Tab ist die Sperre weg; neu anfragen. */
export function lockLost(): void {
  lock = null
}
