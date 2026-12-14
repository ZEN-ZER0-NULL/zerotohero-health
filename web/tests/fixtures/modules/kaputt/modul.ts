import type { ModuleDescription } from '../../../../src/lib/registry.ts'

// Absichtlich fehlerhaft: falscher Schlüssel, unbekannte gelesene Kennzahl, fehlende Kachel.
export default {
  id: 'kaputt',
  name: 'Kaputt',
  version: '0.1.0',
  accent: 'green',
  tiles: [{ id: 'x', title: 'X', component: 'GibtEsNicht' }],
  provides: [{ key: 'anderes.wert', label: 'Wert', unit: '' }],
  reads: ['schlaf.dauer_min'],
} satisfies ModuleDescription
