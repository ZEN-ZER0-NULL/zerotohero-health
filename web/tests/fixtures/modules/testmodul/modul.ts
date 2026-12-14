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
} satisfies ModuleDescription
