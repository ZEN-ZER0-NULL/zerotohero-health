// Kurzer Lob-Moment nach dem Eintragen von Selbstgekochtem (Entscheidung 45).
import { localDate } from '../../web/src/lib/dates'
import { TE } from './texte'
import { cookStreak, cookedDays, nextPraise } from './recipe'
import { diary } from './entries.svelte'

export const lob = $state({ text: '', streak: '', n: 0 })
let last = -1

/** Lob zeigen; die Koch-Serie zählt aus den Einträgen auf dem Gerät. */
export function cheer(): void {
  last = nextPraise(TE.praise.length, last)
  const days = cookStreak(cookedDays(diary.entries), localDate())
  lob.text = TE.praise[last]
  lob.streak = days > 0 ? TE.cookStreak(days) : ''
  lob.n++
}

export function dismiss(): void {
  lob.text = ''
}
