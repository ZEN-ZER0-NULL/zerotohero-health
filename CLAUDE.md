# Zero to Hero Health

Selbst gehostete, quelloffene Gesundheitsplattform aus Modulen. Erste Module: Ernährung und Bewegung.

**Plan (Vision, Anforderungen, Architektur, Fahrplan):** https://claude.ai/artifact/VxnJ3BErZaUxJjWs63DPsx
Der Plan ist die Quelle der Wahrheit. Widerspricht eine Aufgabe dem Plan, nachfragen statt raten.

Vorgänger, nur als Code-Vorlage (nicht weiterentwickeln):
- NutriFree: https://github.com/ZEN-ZER0-NULL/NutriFree (Ernährung, PocketBase-Backend, Tests, CI, Docker)
- STRIKES: https://github.com/ZEN-ZER0-NULL/STRIKES-body-push (Timer-Idee für Bewegung)

## Stack

- Backend: PocketBase 0.40.6 (Migrationen und Hooks in JavaScript)
- Web-App: Svelte 5, TypeScript (strict), Vite, installierbare PWA, offline-fähig
- Betrieb: Docker Compose, ein Container, Daten in `./data`
- Tests: `node --test` (Backend gegen echte PocketBase), Vitest (Unit), Playwright (Browser)
- Node 22, Lizenz AGPL-3.0-only

## Feste Regeln

1. **Module sind Ordner im Repo** und werden beim Bauen eingebunden. Der Admin schaltet sie an oder aus. Keine nachinstallierbaren Plugins.
2. **Tabellen tragen ein Präfix pro Modul:** `core_`, `ernaehrung_`, `bewegung_`. Bezeichner nach dem Präfix auf Englisch (`core_metrics`, `ernaehrung_entries`).
3. **Kein Modul greift auf Tabellen eines anderen Moduls zu.** Austausch nur über die Kennzahlen-Tabelle des Kerns (Nutzer, Datum, Kennzahl, Wert, Einheit, Quellmodul). Jedes Modul erklärt in seiner Beschreibungsdatei, welche Kennzahlen es liefert und liest.
4. **Jede Tabelle mit Nutzerdaten** hat API-Regeln, die nur der eigenen Person Zugriff geben. Dafür gibt es immer einen Test mit zwei Nutzern.
5. **Offline zuerst:** Einträge landen auf dem Gerät und werden abgeglichen, sobald der Server erreichbar ist.
6. **Keine Drittanbieter zur Laufzeit:** keine CDNs, keine fremden Schriften, kein Tracking, keine Analyse. Externe Anfragen nur dort, wo der Plan sie vorsieht (Open Food Facts, über den eigenen Server).
7. **Keine Funktionen mit laufenden Kosten** (bezahlte APIs, KI-Dienste).
8. **Kein Medizinprodukt:** erfassen und anzeigen, keine Diagnosen, keine Therapie- oder Dosishinweise.
9. **Formeln mit Quelle:** Jede Berechnung (Bedarf, Verbrauch, Plan-Check) nennt ihre Quelle in `docs/berechnungen.md`. Keine Zahl ohne Beleg; fehlt einer, als Annahme kennzeichnen.
10. **Oberfläche und Doku auf Deutsch**, klare kurze Sätze. In der App heißt es „Kalorien tracken“, nicht „zählen“.

## Arbeitsweise

- Gebaut wird nach dem Fahrplan, Etappe für Etappe. Eine Etappe ist fertig, wenn ihre Abnahmekriterien erfüllt sind (`docs/etappen.md`).
- Kleine Schritte, jeder auf einem eigenen Branch mit Pull Request.
- **Kein Code ohne Test.** Vor jedem Commit laufen Typprüfung und alle Tests grün.
- Architekturentscheidungen, die vom Plan abweichen oder ihn ergänzen, als kurzer Eintrag in `docs/entscheidungen.md` (Nr., Entscheidung, Begründung, Datum).
- Code aus NutriFree übernehmen, wo er passt, und dabei an Präfixe und Modulstruktur anpassen.

## Befehle

Werden in Etappe 1 angelegt und hier eingetragen.
