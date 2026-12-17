/** Anteil des Budgets für den Fortschrittsring der Kachel: 0 bis 1, darüber volle Runde. Reine Anzeige, keine Bewertung. */
export function ringShare(tracked: number, budget: number): { share: number; over: boolean } {
  if (!(budget > 0) || !(tracked > 0)) return { share: 0, over: false }
  const raw = tracked / budget
  return { share: Math.min(raw, 1), over: raw > 1 }
}
