import type { ModuleDescription } from '../../../../src/lib/registry.ts'

// Testmodul für die Unit-Tests des Modul-Registers. Wird nicht ausgeliefert.
export default {
  id: 'testmodul',
  name: 'Testmodul',
  version: '0.1.0',
  accent: 'green',
  menu: { label: 'Test', icon: 'M5 12h14', page: 'Seite' },
  tiles: [{ id: 'heute', title: 'Test heute', component: 'Kachel' }],
  provides: [{ key: 'testmodul.wert', label: 'Testwert', unit: 'x' }],
  reads: [],
  onboarding: [
    {
      id: 'sicherheit',
      title: 'Vorab',
      text: 'Zwei Fragen zur Sicherheit.',
      safety: [
        { id: 'herz', question: 'Hast du eine Herzerkrankung?', hint: 'Sprich vor dem Start mit deiner Ärztin oder deinem Arzt.' },
        { id: 'gelenke', question: 'Hast du Gelenkbeschwerden?', hint: 'Fang langsam an.' },
      ],
    },
    { id: 'ziel', title: 'Dein Testziel', component: 'Schritt' },
  ],
} satisfies ModuleDescription
