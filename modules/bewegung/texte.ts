// Oberflächentexte des Moduls Bewegung an einer Stelle (Regel 14).
export const TB = {
  pageTitle: 'Bewegung',
  intro: 'Hier hältst du fest, was du trainiert hast. Die App empfiehlt und bewertet keine Übungen.',
  goalTitle: 'Wochenziel',
  goalQuestion: 'Wie oft willst du pro Woche trainieren?',
  goalHint: 'Du setzt das Ziel selbst. Drei Trainings sind ein guter Anfang, weniger zählt auch.',
  goalOption: (n: number) => (n === 1 ? '1 Training' : `${n} Trainings`),
  goalLabel: (n: number) => `${n} pro Woche`,
  goalRecommended: 'Vorschlag',
  save: 'Speichern',
  saved: 'Gespeichert.',
  errGoal: 'Bitte ein Wochenziel wählen.',
  settingsTitle: 'Einstellungen',
  beepToggle: 'Piepton beim Wechsel im Timer',
  tileGoal: (n: number) => `Wochenziel: ${n === 1 ? '1 Training' : `${n} Trainings`}`,
  tileNoGoal: 'Noch kein Wochenziel gesetzt.',
} as const
