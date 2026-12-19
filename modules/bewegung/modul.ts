import type { ModuleDescription } from '../../web/src/lib/registry.ts'

// Modul Bewegung (Etappe 4). Die Beschreibung darf nur Typen importieren (modules/README.md),
// deshalb stehen Menü, Kacheln und Sicherheitsfragen hier; alle übrigen Texte in texte.ts (Regel 14).
// Sicherheitsfragen in eigenen Worten zu den Themen des PAR-Q+; der Fragebogen selbst darf nur
// unverändert genutzt werden und wird nicht übernommen (docs/datenquellen.md).
export default {
  id: 'bewegung',
  name: 'Bewegung',
  version: '1.0.0',
  accent: 'green',
  menu: {
    label: 'Bewegung',
    // laufende Figur
    icon: 'M13 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 21l2-6 3 3v5M7 12l3-4 4 1 3 3M10 8l-1 5',
    page: 'Seite',
  },
  tiles: [{ id: 'training', title: 'Training', component: 'KachelTraining', area: 'today', order: 10 }],
  provides: [
    { key: 'bewegung.verbrauch_kcal', label: 'Verbrauch durch Training', unit: 'kcal' },
    { key: 'bewegung.minuten', label: 'Trainingszeit', unit: 'min' },
    { key: 'bewegung.wochenziel', label: 'Wochenziel', unit: 'Trainings' },
  ],
  reads: ['core.gewicht_kg'],
  // Wochen in Folge mit erreichtem Wochenziel, ein Training zu wenig zählt einmal in vier Wochen (Entscheidung 37)
  streak: { label: 'Wochenziel erreicht', key: 'bewegung.minuten', period: 'week', goalKey: 'bewegung.wochenziel', joker: { short: 1, every: 4 } },
  report: [
    { label: 'Trainings', key: 'bewegung.minuten', agg: 'days', goalKey: 'bewegung.wochenziel' },
    { label: 'Trainingszeit', key: 'bewegung.minuten', agg: 'sum', unit: 'min' },
  ],
  // Erinnerung per Push, standardmäßig aus; nur an Tagen ohne eingetragenes Training
  reminders: [{ id: 'training', title: 'Training', text: 'Heute ist noch kein Training eingetragen.', time: '18:00', unless: 'bewegung.minuten' }],
  onboarding: [
    {
      id: 'sicherheit',
      title: 'Vor dem Training',
      text: 'Ein paar Fragen zu deiner Gesundheit. Die App sperrt nichts, sie zeigt dir nur einen Hinweis. Die Antworten lassen sich im Profil ändern.',
      safety: [
        { id: 'heart', question: 'Hast du eine bekannte Erkrankung von Herz oder Kreislauf, zum Beispiel Bluthochdruck?', hint: 'Sprich vor dem Start mit deiner Ärztin oder deinem Arzt, welches Training zu dir passt.' },
        { id: 'chest', question: 'Spürst du Schmerzen oder Druck in der Brust, in Ruhe oder bei Anstrengung?', hint: 'Lass das ärztlich abklären, bevor du trainierst. Bei plötzlichen starken Beschwerden: Notruf 112.' },
        { id: 'dizzy', question: 'Wird dir bei Belastung schwindelig, oder warst du im letzten Jahr ohnmächtig?', hint: 'Lass die Ursache ärztlich abklären, bevor du trainierst.' },
        { id: 'joints', question: 'Hast du Beschwerden an Knochen, Gelenken oder Rücken, die durch Bewegung schlimmer werden können?', hint: 'Frag deine Ärztin, deinen Arzt oder eine Physiotherapie, welche Übungen für dich in Frage kommen.' },
        { id: 'supervised', question: 'Sollst du nach ärztlichem Rat nur unter Aufsicht trainieren?', hint: 'Halte dich an diesen Rat. Die App ersetzt keine Aufsicht.' },
      ],
    },
    { id: 'ziel', title: 'Dein Wochenziel', component: 'Wochenziel' },
  ],
} satisfies ModuleDescription
