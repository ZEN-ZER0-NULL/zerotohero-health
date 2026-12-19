// Vorlagen für den Einstieg: ein Tipp füllt das Formular „Training eintragen“ vor, man ändert,
// was nicht passt. Keine Empfehlung und keine Anleitung (Regel 8), nur eine Abkürzung (Entscheidung 46).
// Jede Vorlage zeigt auf eine Übung aus dem Katalog und eine Stufe, die diese Übung hat (Test).
import type { Intensity } from './katalog'

export interface Vorlage {
  /** ID der Übung im Katalog */
  exercise: string
  intensity: Intensity
  minutes: number
}

export const VORLAGEN: Vorlage[] = [
  { exercise: 'rudergeraet', intensity: 'moderate', minutes: 20 },
  { exercise: 'ergometer', intensity: 'moderate', minutes: 30 },
  { exercise: 'gehen', intensity: 'moderate', minutes: 30 },
  { exercise: 'laufen', intensity: 'moderate', minutes: 30 },
  { exercise: 'zirkel', intensity: 'moderate', minutes: 20 },
  { exercise: 'gewichte', intensity: 'moderate', minutes: 45 },
  { exercise: 'yoga', intensity: 'light', minutes: 20 },
]

/** Übungen, die man live mitstoppen kann: Schnellwahl im Startdialog. */
export const LIVE_SCHNELL = ['ergometer', 'rudergeraet', 'crosstrainer', 'laufen', 'gehen']
