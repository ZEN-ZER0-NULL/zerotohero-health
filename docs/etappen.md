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
- [x] Beschreibungsdatei mit Menüeintrag, Kacheln (Kalorienbudget und Wasser oben unter „Heute“), gelieferten und gelesenen Kennzahlen, Einrichtungsschritten
- [x] Das Register kennt die Kennzahlen des Kerns (`core.gewicht_kg`), damit Module sie in `reads` angeben dürfen (Test)
- [x] Einrichtungsschritte können eine eigene Komponente des Moduls zeigen (für Tempo, Ernährungsform, Unverträglichkeiten), nicht nur Sicherheitsfragen (Unit-Test mit dem Testmodul)
- [x] Das Modul liest Körperdaten nur über `getProfile('ernaehrung')` und das Gewicht nur als Kennzahl `core.gewicht_kg` (Entscheidung 12)
- [x] Alle Tabellen mit Nutzerdaten haben `user` mit `cascadeDelete`, Feld `changed` und Regeln nur für die eigene Person (Test mit zwei Nutzern); Export und Löschen aus Etappe 2 erfassen sie ohne Zusatzcode (Test)
- [x] Oberflächentexte des Moduls an einer Stelle (Regel 14): `texte.ts`, dazu Menü, Kacheln und Sicherheitsfragen in `modul.ts` (Test `web/tests/unit/texte.test.ts`)

### Lebensmittel
- [x] Gemeinsamer Katalog `ernaehrung_foods`: Einträge mit leerem `user` sind für alle lesbar, eigene Lebensmittel nur für die eigene Person (Test mit zwei Nutzern, Entscheidung 16)
- [x] Suche mit Autovervollständigung über Katalog und eigene Lebensmittel; Ernährungsform und Unverträglichkeiten filtern die Treffer
- [x] Barcode-Scan mit der Kamera; unbekannter Barcode wird über den eigenen Server bei Open Food Facts nachgeschlagen und im Katalog gespeichert. Das Gerät spricht nie direkt mit Open Food Facts (Regel 6, Browser-Test ohne fremde Anfragen)
- [x] Open Food Facts bekommt einen eindeutigen User-Agent (`ZTH_OFF_USER_AGENT`, mit Standardwert)
- [x] USDA FoodData Central: Import-Skript, das der Betreiber mit einer selbst geladenen Datei ausführt; die Daten kommen nicht ins Repo
- [x] Bundeslebensmittelschlüssel (BLS) 4.0: Import-Skript wie bei USDA, mit Quellenangabe des MRI; die Daten liegen seit Entscheidung 50 umgewandelt im Repo (`docs/datenquellen.md`)
- [x] Eigene Lebensmittel anlegen und korrigieren; Korrektur eines Katalog-Eintrags legt eine eigene Fassung an
- [x] Kalorien, Eiweiß, Fett, Kohlenhydrate, Ballaststoffe, Zucker und Salz je 100 g oder ml; offizieller Nutri-Score für Packungsware aus Open Food Facts
- [x] `docs/datenquellen.md` aus NutriFree übernommen und angepasst (Regel 15)

### Einträge
- [x] Einträge pro Mahlzeit und lokalem Kalendertag (Regel 12), über die Warteschlange, auch offline (Browser-Test)
- [x] Schnelleintrag nur mit kcal; Favoriten; „Wie gestern“; Mahlzeit auf heute kopieren
- [x] Tagesübersicht mit Kalorienbudget, Makros, Ballaststoffen, Zucker und Salz
- [x] Das Budget wird im Wochenschnitt bewertet, nicht Tag für Tag (Plan, Streaks und Motivation). In der App heißt es „Kalorien tracken“
- [x] Kennzahlen: `ernaehrung.kcal` (gegessen pro Tag) und `ernaehrung.wasser_ml`; jede Änderung aktualisiert die Kennzahl des Tages (Test)

### Bedarf, Ziel und Plan-Check
- [x] Grundumsatz, Gesamtumsatz, Tempo, Untergrenzen und Makros wie in NutriFree, jede Zahl mit Quelle in `docs/berechnungen.md` (Regel 9, Unit-Tests aus NutriFree übernommen)
- [x] Gesamtumsatz mit den Aktivitätsstufen des Kerns (Beruf und Alltag ohne Training), Faktoren 1,25 bis 2,2 nach DGE (Entscheidung 24)
- [x] Grundumsatz und Untergrenze nach biologischem Geschlecht, nur weiblich oder männlich (Entscheidung 23)
- [x] Sicherheitsfragen des Moduls über den Rahmen des Kerns: Schwangerschaft, Stillzeit, Essstörung, Diabetes mit Insulin oder Sulfonylharnstoffen. Bei „Ja“ kein Defizit bzw. Hinweis, keine Therapie- oder Dosishinweise (Regel 8). Kein Defizit unter 16 Jahren (Entscheidung 25)
- [x] Plan-Check alle 14 Tage: Trend über alle Wiegewerte (Ausgleichsgerade, mindestens 4 Werte über 14 Tage), Vorschlag höchstens ±200 kcal, die Person bestätigt (Unit-Tests)

### Wasser und Fasten
- [x] Wasser standardmäßig an; Tagesziel nach EFSA je biologischem Geschlecht statt 35 ml je kg, Quelle in `docs/berechnungen.md` (Entscheidung 25)
- [x] Fasten optional und standardmäßig aus, beschrieben als Werkzeug zum Durchhalten, nicht als Beschleuniger; Timer über Mitternacht in Ortszeit (Test)

## Etappe 4: Bewegung

Etappe 4 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist. Ergebnis: Training wird erfasst, auch mit eigenem Ablauf und Timer, und der geschätzte Verbrauch erhöht das Kalorienbudget anteilig. STRIKES wird damit ersetzbar; archiviert wird es mit Version 1.0 (Etappe 5).

Grundlage sind Plan, Abschnitt „Anforderungen an das Modul Bewegung“, und die Entscheidungen 4 und 8. Das Modul ist ein Tracker, kein Trainingsplaner: Es empfiehlt und bewertet keine Übungen (Regel 8).

Das Modul liegt in `modules/bewegung/`, Akzentfarbe Grün, Tabellen mit Präfix `bewegung_`. Vom Timer aus STRIKES wird nur die Idee übernommen (Plan, „Aus STRIKES nicht übernommen“).

### Modul und Kern
- [x] Beschreibungsdatei mit Menüeintrag „Bewegung“, Kachel „Training“ unter „Heute“, gelieferten und gelesenen Kennzahlen, Einrichtungsschritten
- [x] Liest das Gewicht nur als Kennzahl `core.gewicht_kg` und Körperdaten nur über `getProfile('bewegung')` (Entscheidung 12)
- [x] Kein Zugriff auf Tabellen von Ernährung und umgekehrt; Austausch nur über Kennzahlen (Regel 3, Test `web/tests/unit/grenzen.test.ts`)
- [x] Alle Tabellen mit Nutzerdaten haben `user` mit `cascadeDelete`, Feld `changed` und Regeln nur für die eigene Person (Test mit zwei Nutzern); Export und Löschen erfassen sie ohne Zusatzcode (Test über alle Tabellen `bewegung_*`, wie bei Ernährung)
- [x] Geschrieben wird nur über die Warteschlange des Kerns, auch offline (Regel 5, Browser-Test)
- [x] Oberflächentexte in `modules/bewegung/texte.ts` (Regel 14, Test wie bei Ernährung)

### Einrichtung
- [x] Wochenziel selbst gesetzt (Trainings pro Woche, Vorschlag 3, änderbar); keine Vorgabe, keine Bewertung
- [x] Sicherheitsfragen des Moduls über den Rahmen des Kerns, in eigenen Worten nach dem Vorbild des PAR-Q+ (Herz, Brustschmerz, Schwindel, Gelenke, ärztliche Vorgabe). Bei „Ja“ nur der Hinweis, das Training mit Ärztin oder Arzt abzusprechen, keine Sperre, keine Therapiehinweise (Regel 8). Der PAR-Q+ selbst wird nicht übernommen, weil er nur unverändert und vollständig genutzt werden darf (`docs/datenquellen.md`)

### Übungskatalog
- [x] Startkatalog im Code (`modules/bewegung/katalog.ts`, Entscheidung 34), eigene Übungen in `bewegung_exercises` nur für die eigene Person (Test mit zwei Nutzern)
- [x] Startkatalog mit Übungen für zu Hause (Körpergewicht, Ergometer) und Alltagsaktivitäten (Gehen, Radfahren, Studio), im Repo mitgeliefert, in eigenen Worten; jede Übung mit Code und MET-Wert aus dem Compendium 2024, Werte unverändert (`docs/datenquellen.md`)
- [x] Art der Erfassung je Übung: Sätze × Wiederholungen, Haltedauer oder Dauer mit Intensität
- [x] Suche über Katalog und eigene Übungen; eigene Übung anlegen und korrigieren, mit MET-Wert aus einer Liste von Compendium-Aktivitäten statt freier Zahl
- [x] Übungen aus wger nur, wenn die Lizenz jedes übernommenen Eintrags geprüft und genannt ist; sonst nicht in dieser Etappe (nicht übernommen)

### Freies Erfassen
- [x] Training eintragen mit Aktivität, Dauer und Intensität (Liste), am lokalen Kalendertag (Regel 12); ändern und löschen
- [x] Tagesübersicht der Trainings mit Dauer und geschätztem Verbrauch; Wochenstand gegen das Wochenziel

### Eigene Abläufe mit Timer

Nach Etappe 5 durch Vorlagen und die Live-Stoppuhr ersetzt (Entscheidung 46). Die Punkte bleiben als Stand der Etappe stehen.

- [x] Ablauf aus dem Katalog zusammenstellen: Übungen, Wiederholungen oder Dauer, Pausen; Reihenfolge ändern, Ablauf kopieren und löschen
- [x] Der Timer zeigt aktuelle Übung, Wiederholungen oder Restzeit und die nächste Übung; Pause, Weiter, Übung überspringen
- [x] Die Zeit läuft über Zeitstempel, nicht über gezählte Intervalle: Sperrbildschirm, Tab-Wechsel oder Neuladen verlieren keine Zeit (Unit-Test mit künstlicher Uhr)
- [x] Kurzer Piepton bei jedem Wechsel, im Browser erzeugt (Web Audio, keine Tondatei von außen); standardmäßig an, abschaltbar. Der Bildschirm bleibt an, wo der Browser das erlaubt (Wake Lock)
- [x] Am Ende „Alles gemacht“ mit Korrektur von ausgelassenen oder geänderten Übungen, dann ein Eintrag je Übung (Entscheidung 36; Browser-Test mit künstlicher Uhr)

### Verbrauch und Kennzahlen
- [x] Verbrauch = (MET − 1) × kg × Stunden. Abgezogen wird 1 MET, weil der Ruheumsatz schon im Gesamtumsatz von Ernährung steckt; Formel, Quellen und Ungenauigkeiten in `docs/berechnungen.md` (Regel 9, Unit-Tests). Der korrigierte MET nach Kozey et al. ist eine spätere Verbesserung, nicht Teil dieser Etappe
- [x] Ohne Gewicht kein Verbrauch, sondern ein Hinweis
- [x] Kennzahlen `bewegung.verbrauch_kcal` und `bewegung.minuten` pro lokalem Tag, vom Server bei jeder Änderung neu berechnet (Test wie `ernaehrung.kcal`)
- [x] Ernährung liest `bewegung.verbrauch_kcal` und rechnet davon 50 % ins Tagesbudget, einstellbar von 0 bis 100 % in den Einstellungen von Ernährung; 0 % ist der Aus-Schalter (Entscheidung 4, Browser-Test über beide Module)
- [x] Ohne Modul Bewegung bleibt das Budget unverändert; Ernährung funktioniert weiter allein (Test)
- [x] Nach einem Training zeigt die App den Hinweis, mehr zu trinken; das Wasserziel bleibt gleich (Entscheidung 33)

### Nicht in dieser Etappe
- Streaks, Joker-Tag, Kalender und Erinnerungen kommen mit Etappe 5. Diese Etappe liefert dafür die Kennzahlen und das Wochenziel.

## Etappe 5: Motivation und Alltag

Etappe 5 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist. Ergebnis: Version 1.0 für andere. Danach werden NutriFree und STRIKES archiviert.

Grundlage sind Plan, Abschnitte „Streaks und Motivation“, „Erinnerungen“ und „Aus NutriFree in den Kern“, sowie die offenen Punkte „Vor Etappe 5“. Streaks ja, Level, Punkte und Erfolge nein. Eine gerissene Streak soll nicht zum Aufgeben verleiten: keine Strafen, keine roten Warnungen, kein Vergleich mit anderen.

Alles in dieser Etappe gehört zum Kern. Der Kern liest dafür nur Kennzahlen (`core_metrics`) und die Beschreibungen der Module, keine Tabellen der Module (Regel 3).

### Streaks
- [x] Module melden ihre Streak in der Beschreibungsdatei an: Name, Kennzahl, Regel (täglich oder wöchentlich), Puffer. Das Register prüft die Angaben (Unit-Test)
- [x] Ernährung: Tage in Folge mit getrackten Kalorien (Kennzahl `ernaehrung.kcal` vorhanden), egal ob über oder unter dem Budget; kein Puffer
- [x] Bewegung: Wochen in Folge (Mo–So), in denen das selbst gesetzte Wochenziel erreicht ist (Trainingstage, Entscheidung 35). Joker: Eine Woche mit genau einem Training zu wenig zählt trotzdem, höchstens einmal in vier aufeinanderfolgenden Wochen (Entscheidung 37)
- [x] Gerechnet wird am lokalen Kalendertag (Regel 12); der laufende Tag und die laufende Woche brechen eine Streak nicht, solange sie nicht vorbei sind (Unit-Tests mit festen Daten, auch über Sommerzeit und Jahreswechsel)
- [x] Anzeige unter „Heute“: aktuelle Streak je Modul und die längste bisher. Reißt eine Streak, zeigt die App einen ruhigen Satz zum Neustart, keinen Verlust in Rot
- [x] Nur Module, die die Person nutzt, haben eine Streak; abgewählt heißt ausgeblendet, nicht gerissen

### Urlaubsmodus
- [x] Zeitraum mit Beginn und Ende (lokale Tage) in `core_vacations`, nur für die eigene Person (Test mit zwei Nutzern), über die Warteschlange (Regel 5)
- [x] Urlaubstage pausieren alle Streaks: Sie zählen weder als Treffer noch als Lücke (Unit-Test); bei Bewegung zählt eine Woche mit Urlaubstagen nur, wenn das Ziel trotzdem erreicht ist, sonst ist sie neutral (Entscheidung 37)
- [x] Während des Urlaubs keine Erinnerungen (Backend-Test)

### Kalender
- [x] Monatsansicht im Kern: je Tag Markierungen aus den Kennzahlen der genutzten Module (getrackt, Training, Gewicht) und Urlaubstage; Wochen beginnen am Montag
- [x] Antippen eines Tages zeigt die Kennzahlen dieses Tages; Module können auf ihre eigene Tagesansicht verlinken
- [x] Ohne Netz zeigt der Kalender den Stand auf dem Gerät

### Wochenbericht
- [x] Je Kalenderwoche (Mo–So): Wochenschnitt Gewicht und Veränderung zur Vorwoche, getrackte Tage, Schnitt gegessen an getrackten Tagen (ohne Budget, Entscheidung 38), Trainings gegen Wochenziel, Trainingsminuten. Alles aus Kennzahlen; Formeln mit Quelle in `docs/berechnungen.md` (Regel 9)
- [x] Beschreibend, nicht wertend: keine Noten, keine Empfehlungen (Regel 8)
- [x] Ab Montag ist der Bericht der Vorwoche unter „Heute“ einmal sichtbar und danach im Kalender abrufbar

### Erinnerungen
- [x] Push auch bei geschlossener App über Web Push mit VAPID; Schlüssel erzeugt der Server beim ersten Start und speichert sie in der Instanz. Keine Drittanbieter außer dem Push-Dienst des Browsers (Regel 6; Eintrag in `docs/entscheidungen.md`, wie der Server ohne Zusatzdienst signiert)
- [x] Module melden Erinnerungen in der Beschreibungsdatei an: Text, Standardzeit, Bedingung über eine Kennzahl (z. B. „heute noch nichts getrackt“ = `ernaehrung.kcal` fehlt)
- [x] Je Erinnerung an/aus und Uhrzeit in Ortszeit der Person; standardmäßig aus, bis die Person sie einschaltet und der Browser es erlaubt
- [x] Der Server schickt nur, wenn die Bedingung am lokalen Tag noch gilt, höchstens einmal pro Tag und Erinnerung (Backend-Test mit künstlicher Zeit)
- [x] Abo pro Gerät in `core_push`, nur für die eigene Person; abgelaufene Abos räumt der Server weg; Abmelden und Konto löschen entfernen sie
- [x] Die Einrichtung erklärt das Installieren auf dem Handy, mit dem Hinweis, dass Erinnerungen auf dem iPhone erst ab iOS 16.4 und nur vom Home-Bildschirm ankommen

### Datenschutz und Hinweise
- [x] Haftungshinweis in der App (kein Medizinprodukt, keine Diagnosen, Schätzungen sind Schätzungen) und vor dem ersten Eintrag einmal bestätigt
- [x] Seite „Datenschutz“ in der App: welche Daten wo liegen, wer sie sieht (Betreiber der Instanz), Export und Löschen. Der Betreiber kann Name und Kontakt in den Einstellungen eintragen
- [x] Vorlage in `docs/betrieb.md` für Betreiber, die eine Instanz für andere öffnen: Gesundheitsdaten nach DSGVO Art. 9, Einwilligung, Auskunft, Löschung, Backups. Ausdrücklich als Vorlage gekennzeichnet, keine Rechtsberatung

### Version 1.0
- [x] Alle Abnahmekriterien der Etappen 1 bis 5 erfüllt, CI grün, Docker-Image startet frisch und mit Daten aus Etappe 4 (Migrationstest: `tests/migration.test.mjs` mit Code und Daten aus Etappe 4; Docker-Job der CI aktualisiert ein Image aus Etappe 4)
- [x] Versionsnummer 1.0.0 in App und Modulen, `CHANGELOG.md`, README auf Stand
- [x] Browser-Test „ein Tag im Leben“: einrichten, essen tracken, trainieren, Streaks, Kalender, Wochenbericht, Urlaub, Erinnerung zustellen (mit künstlicher Uhr)

### Nicht in dieser Etappe
- Rezepte, Einkaufsliste, Mikronährstoffe, Vorlagen, Mehrsprachigkeit (nach Version 1.0)
- Import von Smartwatches und Health Connect
- Archivieren von NutriFree und STRIKES macht Zen auf GitHub, sobald Version 1.0 steht
