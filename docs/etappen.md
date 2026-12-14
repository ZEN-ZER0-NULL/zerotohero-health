# Abnahmekriterien

## Etappe 1: Gerüst

Etappe 1 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist.

### Repo
- [x] `LICENSE` mit AGPL-3.0, `package.json` mit `"license": "AGPL-3.0-only"`
- [x] `README.md` auf Deutsch: Zweck, Stand, Selbst hosten, Entwicklung, Lizenz
- [x] `CLAUDE.md`, `docs/plan.md`, `docs/entscheidungen.md` mit den Entscheidungen aus dem Plan, `docs/etappen.md`
- [x] `.env.example` mit allen Einstellungen (Präfix `ZTH_`), `.gitignore`, `.dockerignore`

### Betrieb
- [x] `docker compose up -d --build` startet die App auf `127.0.0.1:8090`
- [x] `GET /api/health` antwortet mit 200, die Startseite lädt, das Manifest heißt „Zero to Hero Health“
- [x] Daten liegen in `./data`, der Container läuft nicht als root

### Konten
- [x] Konto anlegen, anmelden, abmelden in der App
- [x] Feld `role` am Nutzer (`user` oder `admin`); nur ein Admin kann Rollen ändern
- [x] `ZTH_OPEN_SIGNUP=false` sperrt die freie Registrierung (Test)

### Modul-Register
- [x] Typ für die Modulbeschreibung (mindestens: id, Name, Version, Menüeintrag, Dashboard-Kacheln, gelieferte und gelesene Kennzahlen)
- [x] Register lädt alle Module aus `modules/` beim Bauen und prüft ihre Beschreibung (doppelte id, gelesene Kennzahl, die kein Modul liefert, Schlüssel ohne eigenen Modulnamen → Fehler beim Bauen)
- [x] Ohne Module zeigt das Dashboard einen leeren Zustand
- [x] Unit-Test mit einem Testmodul: erscheint im Menü und auf dem Dashboard
- [x] Admin legt fest, welche Module auf der Instanz verfügbar sind; ein abgeschaltetes Modul erscheint weder im Menü noch auf dem Dashboard (Test). Das Ein- und Ausschalten pro Nutzer folgt in Etappe 2 (Entscheidung 9)

### Kennzahlen
- [x] Tabelle `core_metrics` (user, date, key, value, unit, source_module)
- [x] Test mit zwei Nutzern: B sieht und ändert keine Kennzahlen von A
- [x] Kennzahl-Schlüssel tragen den Modulnamen (`modul.kennzahl`). Ein Hook lehnt Kennzahlen ab, die kein Modul in seiner Beschreibung anmeldet, oder deren Schlüssel nicht zu `source_module` passt (Test). Code-Konvention, keine Sicherheitsgrenze (Entscheidung 8)

### Offline und Datenschutz
- [x] Service Worker: die App startet ohne Netz (Browser-Test)
- [x] Browser-Test: Die Seite fragt keine fremden Server an, setzt keine Cookies von Dritten

### CI
- [x] GitHub Actions: Typprüfung, Unit-Tests, Backend-Tests gegen echte PocketBase, Browser-Tests, Docker-Build mit Start und Health-Check

## Etappe 2: Kern

Etappe 2 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist. Ergebnis: Ein Nutzer richtet sich ein, trägt sein Gewicht ein, sieht den Verlauf, wählt seine Module und kann alle Daten exportieren oder sein Konto löschen. Die Instanz sichert sich jede Nacht selbst.

Grundlage sind die Entscheidungen 11 bis 17 in `docs/entscheidungen.md`.

### Konten und Einladungen
- [x] Admin schaltet in der App zwischen freier Registrierung und nur auf Einladung um; der Server hält sich daran (Test)
- [x] `ZTH_OPEN_SIGNUP` gilt nur beim allerersten Start einer Instanz. Danach zählt allein der Schalter in der App; eine spätere Änderung der Umgebungsvariable ändert nichts (Test, Entscheidung 11)
- [x] Admin erstellt Einladungslinks: einmalig nutzbar, mit Ablaufdatum (Standard 7 Tage), widerrufbar
- [x] Mit gültiger Einladung ist die Registrierung auch bei geschlossener Anmeldung möglich; abgelaufene, benutzte oder widerrufene Einladungen werden abgelehnt (Test)
- [x] Admin sieht die Konten der Instanz und ändert Rollen in der App. Der letzte Admin kann sich die Rolle nicht selbst nehmen (Test)

### Einrichtung und Profil
- [x] Nach der ersten Anmeldung führt die Einrichtung durch: Geburtsjahr (Entscheidung 13), „Biologisches Geschlecht“ (weiblich, männlich) mit kurzer Erklärung, dass die Formeln mit dem Körperbau rechnen und nichts über die Identität aussagen (Entscheidungen 14 und 23), Größe, aktuelles Gewicht, Aktivitätsniveau in Beruf und Alltag (ohne Training), Ziel (abnehmen, halten, zunehmen; Zielgewicht optional)
- [x] Eingaben mit Grenzen geprüft, auf dem Server und in der App (Test)
- [x] Module hängen eigene Schritte an die Einrichtung an (Feld `onboarding` in der Modulbeschreibung). Der Kern stellt dafür einen Rahmen für Sicherheitsfragen mit Ja/Nein-Antworten und Hinweistext bereit. Unit-Test mit dem Testmodul
- [x] Die Einrichtung erklärt das Installieren auf dem Handy, mit Hinweis auf iOS 16.4 und den Home-Bildschirm
- [x] Profil: alle Angaben änderbar; die Einrichtung lässt sich erneut starten
- [x] Modulwahl pro Nutzer: Jeder schaltet die Module ein, die der Admin für die Instanz freigegeben hat. Abgewählte Module erscheinen nicht im Menü und nicht auf dem Dashboard (Test, Entscheidung 9)
- [x] Profilfelder sind nur für die eigene Person lesbar und änderbar (Test mit zwei Nutzern)
- [x] Module lesen das Profil nur über eine Funktion des Kerns, nie direkt aus Kern-Tabellen (Entscheidung 12); Unit-Test mit dem Testmodul

### Gewichtsverlauf
- [x] Tabelle `core_weights` (user, date, weight_kg), ein Wert pro Tag, nur für die eigene Person (Test mit zwei Nutzern)
- [x] Gewicht eintragen, ändern, löschen; Datum als lokaler Kalendertag (Regel 12, Test über Mitternacht in einer anderen Zeitzone)
- [x] Verlauf als Diagramm mit Wochenschnitt; Formel und Quelle in `docs/berechnungen.md`
- [x] Jeder Eintrag aktualisiert die Kennzahl `core.gewicht_kg` für den Tag, damit Module neu rechnen können; `core` liefert Kennzahlen wie ein Modul (Test, Entscheidung 12)
- [x] Offline eingetragenes Gewicht erscheint sofort und wird nach dem Abgleich auf dem Server gespeichert (Browser-Test)

### Dashboard
- [x] Oben „Heute“, darunter „Fortschritt“ mit Gewichtsverlauf und Wochenschnitt, danach die Kacheln der Module (Reihenfolge nach Plan)
- [x] Ohne Gewichtseinträge zeigt „Fortschritt“ einen Hinweis zum ersten Eintrag

### Export und Löschen
- [x] Nutzer laden alle eigenen Daten als JSON herunter: Profil und alle Tabellen mit Feld `user`, auch die von Modulen (Test mit einer Modul-Tabelle, Entscheidung 16)
- [x] Gemeinsame Kataloge (Einträge mit leerem `user`, etwa Lebensmittel oder Übungen) landen nicht im Export; Export und Löschen fassen nur Zeilen mit der eigenen ID an (Test)
- [x] Der Export enthält keine Daten anderer Nutzer und keine Passwort-Hashes (Test)
- [x] Konto löschen mit Bestätigung entfernt alle Daten der Person in allen Tabellen, über `cascadeDelete` an der Verknüpfung zum Nutzer, nicht über eigene Schleifen. Test mit zwei Nutzern: Die Daten der anderen Person und Katalog-Einträge bleiben
- [x] Prüfung in den Backend-Tests: Jede Tabelle mit Feld `user` hat dort `cascadeDelete` (Test)

### Datensicherung
- [x] Nächtliche Backups der ganzen Instanz sind ab der ersten Migration an (PocketBase-Backups, Zeitplan `0 3 * * *`, die letzten 7 bleiben). Ob PocketBase den Zeitplan in UTC oder Ortszeit ausführt, wird geprüft und in der README genannt
- [x] Optional Upload auf S3, über Einstellungen in `.env` (`ZTH_BACKUP_S3_*`)
- [x] Admin-Bereich der App zeigt das letzte Backup und den Hinweis, dass mindestens eine Kopie außerhalb des Servers liegen muss
- [x] README beschreibt, wie man ein Backup wiederherstellt

### Offline
- [x] Warteschlange im Kern: Änderungen landen in IndexedDB und werden in der richtigen Reihenfolge abgeglichen; Status in der Kopfzeile („Synchron“, „n wartend“, „Offline“)
- [x] IDs erzeugt das Gerät (15 Zeichen, a-z und 0-9, wie `ids.ts` in NutriFree). Wird ein Eintrag erneut gesendet, entsteht er nicht doppelt (Test, Entscheidung 17)
- [x] Konflikte: Die letzte Änderung gewinnt (Unit-Test, Entscheidung 17)
- [x] Abmelden löscht die lokalen Daten der Person auf dem Gerät; warten noch Änderungen, warnt die App vorher (Browser-Test)

## Etappe 3: Ernährung

Etappe 3 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist. Ergebnis: erster Stand für den täglichen Eigengebrauch; danach kann NutriFree abgeschaltet werden (Plan, Fahrplan).

Grundlage sind die Entscheidungen 22 bis 25 in `docs/entscheidungen.md`.

Das Modul liegt in `modules/ernaehrung/`, Akzentfarbe Mauve, Tabellen mit Präfix `ernaehrung_`. Code aus NutriFree wird übernommen und an Präfixe, Modulstruktur, Warteschlange und Profil des Kerns angepasst.

### Modul und Kern
- [ ] Beschreibungsdatei mit Menüeintrag, Kacheln (Kalorienbudget und Wasser oben unter „Heute“), gelieferten und gelesenen Kennzahlen, Einrichtungsschritten
- [x] Das Register kennt die Kennzahlen des Kerns (`core.gewicht_kg`), damit Module sie in `reads` angeben dürfen (Test)
- [x] Einrichtungsschritte können eine eigene Komponente des Moduls zeigen (für Tempo, Ernährungsform, Unverträglichkeiten), nicht nur Sicherheitsfragen (Unit-Test mit dem Testmodul)
- [ ] Das Modul liest Körperdaten nur über `getProfile('ernaehrung')` und das Gewicht nur als Kennzahl `core.gewicht_kg` (Entscheidung 12)
- [ ] Alle Tabellen mit Nutzerdaten haben `user` mit `cascadeDelete`, Feld `changed` und Regeln nur für die eigene Person (Test mit zwei Nutzern); Export und Löschen aus Etappe 2 erfassen sie ohne Zusatzcode (Test)
- [ ] Oberflächentexte des Moduls an einer Stelle (Regel 14)

### Lebensmittel
- [x] Gemeinsamer Katalog `ernaehrung_foods`: Einträge mit leerem `user` sind für alle lesbar, eigene Lebensmittel nur für die eigene Person (Test mit zwei Nutzern, Entscheidung 16)
- [ ] Suche mit Autovervollständigung über Katalog und eigene Lebensmittel; Ernährungsform und Unverträglichkeiten filtern die Treffer (Suche steht; der Filter kommt mit den Angaben zu Ernährungsform und Unverträglichkeiten im Schritt Bedarf und Ziel)
- [x] Barcode-Scan mit der Kamera; unbekannter Barcode wird über den eigenen Server bei Open Food Facts nachgeschlagen und im Katalog gespeichert. Das Gerät spricht nie direkt mit Open Food Facts (Regel 6, Browser-Test ohne fremde Anfragen)
- [x] Open Food Facts bekommt einen eindeutigen User-Agent (`ZTH_OFF_USER_AGENT`, mit Standardwert)
- [x] USDA FoodData Central: Import-Skript, das der Betreiber mit einer selbst geladenen Datei ausführt; die Daten kommen nicht ins Repo
- [ ] Bundeslebensmittelschlüssel (BLS) 4.0: Import-Skript wie bei USDA, mit Quellenangabe des MRI; die Daten kommen nicht ins Repo (`docs/datenquellen.md`)
- [x] Eigene Lebensmittel anlegen und korrigieren; Korrektur eines Katalog-Eintrags legt eine eigene Fassung an
- [x] Kalorien, Eiweiß, Fett, Kohlenhydrate, Ballaststoffe, Zucker und Salz je 100 g oder ml; offizieller Nutri-Score für Packungsware aus Open Food Facts
- [x] `docs/datenquellen.md` aus NutriFree übernommen und angepasst (Regel 15)

### Einträge
- [x] Einträge pro Mahlzeit und lokalem Kalendertag (Regel 12), über die Warteschlange, auch offline (Browser-Test)
- [x] Schnelleintrag nur mit kcal; Favoriten; „Wie gestern“; Mahlzeit auf heute kopieren
- [ ] Tagesübersicht mit Kalorienbudget, Makros, Ballaststoffen, Zucker und Salz (Summen stehen; das Budget kommt mit Bedarf und Ziel)
- [ ] Das Budget wird im Wochenschnitt bewertet, nicht Tag für Tag (Plan, Streaks und Motivation). In der App heißt es „Kalorien tracken“
- [ ] Kennzahlen: `ernaehrung.kcal` (gegessen pro Tag) und `ernaehrung.wasser_ml`; jede Änderung aktualisiert die Kennzahl des Tages (Test) (`ernaehrung.kcal` steht; Wasser folgt mit Wasser und Fasten)

### Bedarf, Ziel und Plan-Check
- [ ] Grundumsatz, Gesamtumsatz, Tempo, Untergrenzen und Makros wie in NutriFree, jede Zahl mit Quelle in `docs/berechnungen.md` (Regel 9, Unit-Tests aus NutriFree übernommen)
- [ ] Gesamtumsatz mit den Aktivitätsstufen des Kerns (Beruf und Alltag ohne Training), Faktoren 1,25 bis 2,2 nach DGE (Entscheidung 24)
- [ ] Grundumsatz und Untergrenze nach biologischem Geschlecht, nur weiblich oder männlich (Entscheidung 23)
- [ ] Sicherheitsfragen des Moduls über den Rahmen des Kerns: Schwangerschaft, Stillzeit, Essstörung, Diabetes mit Insulin oder Sulfonylharnstoffen. Bei „Ja“ kein Defizit bzw. Hinweis, keine Therapie- oder Dosishinweise (Regel 8). Kein Defizit unter 16 Jahren (Entscheidung 25)
- [ ] Plan-Check alle 14 Tage: Trend über alle Wiegewerte (Ausgleichsgerade, mindestens 4 Werte über 14 Tage), Vorschlag höchstens ±200 kcal, die Person bestätigt (Unit-Tests)

### Wasser und Fasten
- [ ] Wasser standardmäßig an; Tagesziel nach EFSA je biologischem Geschlecht statt 35 ml je kg, Quelle in `docs/berechnungen.md` (Entscheidung 25)
- [ ] Fasten optional und standardmäßig aus, beschrieben als Werkzeug zum Durchhalten, nicht als Beschleuniger; Timer über Mitternacht in Ortszeit (Test)
