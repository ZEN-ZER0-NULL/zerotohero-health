# Module

Jedes Modul ist ein Ordner `modules/<id>/` und wird beim Bauen eingebunden (Entscheidung 2).

```
modules/<id>/
  modul.ts         Beschreibung (Pflicht), Standard-Export vom Typ ModuleDescription
  <Seite>.svelte   Seite für den Menüeintrag (optional)
  <Kachel>.svelte  Kacheln für das Dashboard (optional)
  texte.ts         Oberflächentexte des Moduls (Regel 14)
  tests/           Unit-Tests (Vitest, laufen mit `npm test` in web/)
  scripts/         Skripte für den Betreiber, z. B. Importe (optional)
  server/          Server-Teil (optional, siehe unten)
```

Beispiel `modul.ts`:

```ts
import type { ModuleDescription } from '../../web/src/lib/registry.ts'

export default {
  id: 'bewegung',
  name: 'Bewegung',
  version: '0.1.0',
  accent: 'green',
  menu: { label: 'Bewegung', icon: 'M13 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', page: 'Seite' },
  // area: 'goal' = ganz oben über den Streaks (Fortschritt zum Ziel), 'today' = unter den Streaks,
  // sonst nach „Fortschritt“. order: Reihenfolge im Bereich über alle Module (kleiner zuerst, Standard 100).
  // size: 'wide' = ganze Zeile; eine halbe Kachel ohne Nachbarn bekommt die Zeile auch.
  tiles: [{ id: 'heute', title: 'Training heute', component: 'KachelHeute', area: 'today' }],
  provides: [{ key: 'bewegung.verbrauch_kcal', label: 'Verbrauch', unit: 'kcal' }],
  reads: [],
  // optional: Streak aus eigenen Kennzahlen; ein Tag zählt, wenn es für `key` einen Wert gibt.
  // period 'day': Tage in Folge. period 'week': Wochen in Folge mit Ziel aus goalKey, optional Joker.
  streak: { label: 'Wochenziel erreicht', key: 'bewegung.minuten', period: 'week', goalKey: 'bewegung.wochenziel', joker: { short: 1, every: 4 } },
  // optional: Zeilen im Wochenbericht des Kerns; agg 'days' | 'avg' | 'sum', optional mit Ziel
  report: [{ label: 'Trainings', key: 'bewegung.minuten', agg: 'days', goalKey: 'bewegung.wochenziel' }],
  // optional: Erinnerungen per Push; kommt um `time` (Ortszeit), wenn `unless` am Tag noch fehlt. Standardmäßig aus
  reminders: [{ id: 'training', title: 'Training', text: 'Heute ist noch kein Training eingetragen.', time: '18:00', unless: 'bewegung.minuten' }],
  // optional: eigene Schritte in der Einrichtung, nach denen des Kerns
  onboarding: [
    {
      id: 'sicherheit',
      title: 'Vor dem Start',
      safety: [{ id: 'herz', question: 'Hat dir ärztlicher Rat von Sport abgeraten?', hint: 'Sprich vor dem Training mit deiner Ärztin oder deinem Arzt.' }],
    },
  ],
} satisfies ModuleDescription
```

Regeln, die beim Bauen geprüft werden (`npm run modules` im Ordner `web`):

- `id` entspricht dem Ordnernamen, nur `a-z`, `0-9` und `_`, einmalig; `core` ist reserviert.
- Version im Format `X.Y.Z`, Akzentfarbe aus der Palette des Kerns.
- Gelieferte Kennzahlen beginnen mit `<id>.` und sind einmalig.
- Gelesene Kennzahlen muss ein anderes Modul oder der Kern liefern (`core.gewicht_kg`).
- Eine Streak zählt nur eigene Kennzahlen (`key`, bei Wochen auch `goalKey`); der Joker hat ganze Zahlen ab 1. Gerechnet wird im Kern (`web/src/lib/streaks.ts`), Urlaubstage sind neutral. Mehrere Streaks als Liste, ab der zweiten mit eindeutiger `id` (z. B. Ernährung: Kalorien getrackt und Selbst gekocht, Entscheidung 45).
- Zeilen im Wochenbericht nutzen nur eigene Kennzahlen. Der Kalender öffnet die Seite eines Moduls an einem Tag; die Seite holt ihn mit `takeFocusDate()` aus `web/src/lib/nav.svelte.ts` ab.
- Erinnerungen prüfen nur eigene Kennzahlen (`unless`), haben eine Uhrzeit `HH:MM`, Titel (höchstens 60 Zeichen) und Text (höchstens 160). Ihr Schlüssel ist `<id>.<erinnerung>`. Verschickt wird im Kern (`backend/pb_hooks/lib/push.js`): nicht im Urlaub, nicht bei abgewähltem Modul, höchstens einmal pro Tag.
- Seiten und Kacheln verweisen auf vorhandene `.svelte`-Dateien im Modulordner.
- Einrichtungsschritte und Sicherheitsfragen haben gültige, einmalige IDs; jede Frage hat einen Hinweis, der bei „Ja“ erscheint.
- Ein Einrichtungsschritt kann eine eigene Komponente zeigen (`component`). Sie bekommt die Props `onvalidate` und `goal` (Ziel aus dem vorigen Schritt) und meldet mit `onvalidate` eine Funktion an, die vor „Weiter“ prüft, die Angaben des Moduls über die Warteschlange speichert und `true` zurückgibt, wenn es weitergehen darf (Typ `OnboardingStepProps`).

`npm run modules` schreibt danach `backend/pb_hooks/lib/registry.js`. Der Server lehnt Kennzahlen ab, die dort nicht stehen, und verschickt nur Erinnerungen, die dort stehen. Die Datei wird mit eingecheckt; die CI prüft, ob sie aktuell ist.

Die Beschreibung wird beim Bauen unter Node ohne Übersetzung geladen. Sie darf deshalb nur Typen importieren (`import type`) und keine Svelte-Komponenten.

## Server-Teil

Tabellen, Regeln und Routen eines Moduls liegen in `modules/<id>/server/` (Entscheidung 26):

```
server/migrations/  PocketBase-Migrationen, Name mit `_<id>_`, z. B. 1765800000_ernaehrung_foods.js
server/hooks/       Hooks und Routen, Dateiname beginnt mit `<id>`, z. B. ernaehrung.pb.js
server/lib/         gemeinsamer Code, im Hook geladen mit require(`${__hooks}/<id>/datei.js`)
```

`scripts/server-dirs.mjs` fügt `backend/` und alle Module zu einem Ordner für Migrationen und einem für Hooks zusammen. Das passiert im Container-Build, in den Backend-Tests und in den Browser-Tests. Tabellen tragen das Präfix `<id>_` (Regel 2). Routen liegen unter `/api/<id>/` und prüfen, ob das Modul eingeschaltet ist.

Pakete für die Oberfläche (z. B. ZXing) stehen in `web/package.json` (Entscheidung 27).

## Daten schreiben

Module schreiben ihre Daten über die Warteschlange des Kerns (`engine` aus `web/src/lib/sync.svelte.ts`), nie direkt mit PocketBase. So funktioniert alles auch offline. Jede Tabelle, die so beschrieben wird, braucht ein Feld `changed` (Zahl, ganzzahlig) und ein Feld `user` mit `cascadeDelete` (Entscheidungen 16 und 17).

Zwischenspeicher, die nicht in die Warteschlange gehören (z. B. Lebensmittel aus dem Katalog für die Anzeige ohne Netz), liegen in der Ablage pro Person (`web/src/lib/userstorage.ts`). Abmelden leert sie (Entscheidung 29).

Kennzahlen, die aus mehreren Zeilen entstehen (z. B. Summe eines Tages), rechnet am besten ein Hook des Moduls auf dem Server mit `setMetric` aus `${__hooks}/lib/core.js` (Entscheidung 28).

## Profil lesen

Module lesen das Profil nur über `getProfile('<id>')` aus `web/src/lib/profile.svelte.ts` (Entscheidung 12), nie aus `core_profiles`. Die Funktion liefert Geburtsjahr, Geschlecht für die Berechnung, Größe, Aktivitätsstufe, Ziel, Zielgewicht und nur die Antworten auf die eigenen Sicherheitsfragen. Das Gewicht kommt als Kennzahl `core.gewicht_kg`.

Kennzahlen lesen Module mit `readMetric('<id>', '<schlüssel>')` aus `web/src/lib/metrics.svelte.ts`, nur Schlüssel aus `reads` oder `provides` (Entscheidung 30).

Sicherheitsfragen erfassen und zeigen einen Hinweis. Sie stellen keine Diagnose und geben keine Therapie- oder Dosishinweise (Regel 8).
