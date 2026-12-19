import type { ModuleDescription } from '../../web/src/lib/registry.ts'

// Modul Ernährung (Etappe 3). Die Beschreibung darf nur Typen importieren (modules/README.md),
// deshalb stehen Menü, Kacheln und Sicherheitsfragen hier; alle übrigen Texte in texte.ts (Regel 14).
export default {
  id: 'ernaehrung',
  name: 'Ernährung',
  version: '1.0.0',
  accent: 'peach',
  menu: {
    label: 'Ernährung',
    // Gabel und Messer
    icon: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-1.7 0-3 2-3 5s1.3 4 3 4v9',
    page: 'Seite',
  },
  // Reihenfolge auf dem Dashboard nach dem Alpha-Test (Entscheidung 47): Ziel ganz oben,
  // unter den Streaks Training (Bewegung, order 10), Kalorienbudget, Wasser.
  tiles: [
    { id: 'ziel', title: 'Dein Ziel', component: 'KachelZiel', area: 'goal' },
    { id: 'budget', title: 'Kalorienbudget', component: 'KachelBudget', area: 'today', size: 'wide', order: 20 },
    { id: 'wasser', title: 'Wasser', component: 'KachelWasser', area: 'today', accent: 'sky', order: 30 },
  ],
  provides: [
    { key: 'ernaehrung.kcal', label: 'Gegessen', unit: 'kcal' },
    { key: 'ernaehrung.wasser_ml', label: 'Getrunken', unit: 'ml' },
    // Mahlzeiten des Tages mit mindestens einem selbst gekochten Eintrag (Entscheidung 45)
    { key: 'ernaehrung.selbstgekocht', label: 'Selbst gekocht', unit: 'Mahlzeiten' },
  ],
  reads: ['core.gewicht_kg', 'bewegung.verbrauch_kcal'],
  // Tage in Folge mit getrackten Kalorien, egal ob über oder unter dem Budget; kein Puffer.
  // Koch-Serie: Tage in Folge mit mindestens einer selbst gekochten Mahlzeit (Entscheidung 45).
  streak: [
    { label: 'Kalorien getrackt', key: 'ernaehrung.kcal', period: 'day' },
    { id: 'kochen', label: 'Selbst gekocht', key: 'ernaehrung.selbstgekocht', period: 'day' },
  ],
  report: [
    { label: 'Getrackte Tage', key: 'ernaehrung.kcal', agg: 'days' },
    { label: 'Gegessen im Schnitt der getrackten Tage', key: 'ernaehrung.kcal', agg: 'avg', unit: 'kcal' },
    { label: 'Getrunken im Schnitt', key: 'ernaehrung.wasser_ml', agg: 'avg', unit: 'ml' },
    { label: 'Tage mit Selbstgekochtem', key: 'ernaehrung.selbstgekocht', agg: 'days' },
  ],
  // Erinnerungen per Push, standardmäßig aus; nur wenn am Tag noch nichts eingetragen ist
  reminders: [
    { id: 'tracken', title: 'Kalorien tracken', text: 'Heute ist noch nichts getrackt. Magst du dein Essen eintragen?', time: '19:00', unless: 'ernaehrung.kcal' },
    { id: 'wasser', title: 'Wasser', text: 'Heute ist noch kein Wasser eingetragen.', time: '15:00', unless: 'ernaehrung.wasser_ml' },
  ],
  onboarding: [
    {
      id: 'sicherheit',
      title: 'Vor dem Start',
      text: 'Ein paar Fragen, damit die App dein Ziel sicher plant. Die Antworten lassen sich im Profil ändern.',
      safety: [
        { id: 'pregnant', question: 'Bist du schwanger?', hint: 'In der Schwangerschaft plant die App kein Kaloriendefizit. Deinen Bedarf besprichst du am besten mit Hebamme, Ärztin oder Arzt.' },
        { id: 'breastfeeding', question: 'Stillst du?', hint: 'In der Stillzeit steigt der Bedarf. Die App plant kein Defizit. Sprich Änderungen mit Hebamme, Ärztin oder Arzt ab.' },
        {
          id: 'eating_disorder',
          question: 'Hast oder hattest du eine Essstörung?',
          hint: 'Bei einer Essstörung, auch einer früheren, kann Kalorien tracken belasten. Die App plant dann kein Defizit. Unterstützung gibt es zum Beispiel bei deiner Hausarztpraxis oder einer Beratungsstelle für Essstörungen.',
        },
        {
          id: 'diabetes',
          question: 'Hast du Diabetes und nimmst Insulin oder Sulfonylharnstoffe?',
          hint: 'Mit diesen Medikamenten kann weniger Essen zu Unterzuckerung führen. Sprich Änderungen an deiner Ernährung vorher mit deinem Diabetes-Team ab.',
        },
      ],
    },
    { id: 'ziel', title: 'Tempo und Ernährungsform', component: 'Ziel' },
  ],
} satisfies ModuleDescription
