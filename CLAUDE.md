# Zero to Hero Health

Selbst gehostete, quelloffene Gesundheitsplattform aus Modulen. Erste Module: Ernährung und Bewegung.

**Plan (Vision, Anforderungen, Architektur, Fahrplan):** [`docs/plan.md`](docs/plan.md)
Verbindlich ist `docs/plan.md`. Widerspricht eine Aufgabe dem Plan, nachfragen statt raten.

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

1. **Module sind Ordner im Repo** und werden beim Bauen eingebunden. Der Admin legt fest, welche Module es auf der Instanz gibt; jeder Nutzer schaltet davon ein, was er braucht (Entscheidung 9). Keine nachinstallierbaren Plugins.
2. **Tabellen tragen ein Präfix pro Modul:** `core_`, `ernaehrung_`, `bewegung_`. Bezeichner nach dem Präfix auf Englisch (`core_metrics`, `ernaehrung_entries`).
3. **Kein Modul greift auf Tabellen eines anderen Moduls zu.** Austausch nur über die Kennzahlen-Tabelle des Kerns (Nutzer, Datum, Kennzahl, Wert, Einheit, Quellmodul). Jedes Modul erklärt in seiner Beschreibungsdatei, welche Kennzahlen es liefert und liest. Schlüssel tragen den Modulnamen (`bewegung.verbrauch_kcal`); ein Hook im Kern lehnt nicht angemeldete Kennzahlen und Schlüssel ab, die nicht zu `source_module` passen. Das ist eine Code-Konvention, keine Sicherheitsgrenze (Entscheidung 8).
4. **Jede Tabelle mit Nutzerdaten** hat API-Regeln, die nur der eigenen Person Zugriff geben. Dafür gibt es immer einen Test mit zwei Nutzern.
5. **Offline zuerst:** Einträge landen auf dem Gerät und werden abgeglichen, sobald der Server erreichbar ist. Geschrieben wird nur über die Warteschlange des Kerns (`web/src/lib/sync.svelte.ts`, `engine.create/update/remove`). IDs erzeugt das Gerät; jede so beschriebene Tabelle hat ein Feld `changed` (Zahl, ms), damit die letzte Änderung gewinnt (Entscheidung 17).
6. **Keine Drittanbieter zur Laufzeit:** keine CDNs, keine fremden Schriften, kein Tracking, keine Analyse. Externe Anfragen nur dort, wo der Plan sie vorsieht (Open Food Facts, über den eigenen Server).
7. **Keine Funktionen mit laufenden Kosten** (bezahlte APIs, KI-Dienste).
8. **Kein Medizinprodukt:** erfassen und anzeigen, keine Diagnosen, keine Therapie- oder Dosishinweise.
9. **Formeln mit Quelle:** Jede Berechnung (Bedarf, Verbrauch, Plan-Check) nennt ihre Quelle in `docs/berechnungen.md`. Keine Zahl ohne Beleg; fehlt einer, als Annahme kennzeichnen.
10. **Oberfläche und Doku auf Deutsch**, klare kurze Sätze. In der App heißt es „Kalorien tracken“, nicht „zählen“.
11. **Design „2027“ (Entscheidung 42):** Design-Tokens in `web/src/app.css` sind die einzige Quelle für Farben, Flächen, Radien, Abstände und Schriftgrößen. Nur dunkel: fast schwarzer Grund, satte Bereichsfarben, große Zahlen, Fortschritt als Balken. Nur Systemschriften, Kacheln und Karten, Navigationsleiste unten, Inhalt max. 640 px, Touch-Flächen mindestens 56 px (klein 44 px), sichtbarer Fokus, Kontrast nach WCAG 2.2 AA. Grundbausteine (Karte, Knopf, Chip, Hinweis, Label) liegen im Kern; Module nutzen nur diese und die Akzentnamen der Palette. Jedes Modul hat eine Akzentfarbe (Ernährung `peach` = Orange, Bewegung `green` = Limette); Kacheln können eine eigene Farbe anmelden (Wasser `sky`). Markenfarbe ist das Pink des Logos.

12. **Tage immer in Ortszeit:** Streaks, Tagesbudget und Kennzahlen hängen am lokalen Kalendertag (`YYYY-MM-DD`), nie an UTC.
13. **Zwei Arten Admin:** PocketBase-Superuser = Serverbetrieb (`/_/`); Rolle `admin` in der App = Nutzer und Module verwalten.
14. **Texte zentral:** Oberflächentexte pro Modul an einer Stelle sammeln, nicht über den Code verstreuen (Mehrsprachigkeit kommt später).
15. **Datenquellen mit Lizenz:** Jede externe Datenquelle (Lebensmittel, Übungen, MET-Werte) wird vor der Übernahme auf ihre Lizenz geprüft und in `docs/datenquellen.md` eingetragen. `docs/berechnungen.md` und `docs/datenquellen.md` aus NutriFree sind die Ausgangsbasis.

## Arbeitsweise

- Gebaut wird nach dem Fahrplan, Etappe für Etappe. Eine Etappe ist fertig, wenn ihre Abnahmekriterien erfüllt sind (`docs/etappen.md`).
- Kleine Schritte, jeder auf einem eigenen Branch mit Pull Request.
- **Kein Code ohne Test.** Vor jedem Commit laufen Typprüfung und alle Tests grün.
- Architekturentscheidungen, die vom Plan abweichen oder ihn ergänzen, als kurzer Eintrag in `docs/entscheidungen.md` (Nr., Entscheidung, Begründung, Datum).
- Code aus NutriFree übernehmen, wo er passt, und dabei an Präfixe und Modulstruktur anpassen.

## Befehle

- Backend-Tests: `PB_BIN=/pfad/zu/pocketbase npm test` (startet je Test eine frische PocketBase)
- App starten: `mkdir -p data && docker compose up -d --build`, danach `http://127.0.0.1:8090`
- Betreiber-Konto (Superuser): `docker compose exec zth pocketbase superuser upsert MAIL PASSWORT --dir=/pb/pb_data`

- Web-App (im Ordner `web/`): `npm run dev` (Vite, API über Proxy auf `:8090`), `npm run check` (Typprüfung), `npm test` (Vitest), `PB_BIN=/pfad/zu/pocketbase npm run test:e2e` (Playwright; eigener Chromium über `PW_CHROMIUM=/pfad/zu/chrome`)
- Icons neu erzeugen: `npm run icons` (aus `web/public/icon.svg`)
- Modul-Register: `npm run modules` im Ordner `web/` prüft `modules/*/modul.ts` und schreibt `backend/pb_hooks/lib/registry.js` (nach jeder Änderung an einer Beschreibung ausführen und einchecken). Aufbau eines Moduls: [`modules/README.md`](modules/README.md)
