# Vision: Zero to Hero Health

Dec 14, 2026 · @Zen

## Kurzbeschreibung

Eine quelloffene, selbst gehostete Gesundheitsplattform, die aus Modulen besteht. Ernährung (bisher NutriFree) und Bewegung (bisher STRIKES) sind die ersten beiden Module, weitere wie Schlaf oder psychische Gesundheit können folgen, auch von anderen Entwicklern.

Anlass: Die vorhandenen Apps zum Abnehmen sind teuer und haben nicht die gewünschten Funktionen. Der Entwickler ist selbst der erste Nutzer und baut die App für sein eigenes Ziel, abzunehmen.

## Zielgruppe und Betriebsmodell

Zielgruppe sind technikaffine Self-Hoster. Wer eine Instanz betreibt, kann sie auch für Familie, Freunde oder andere öffnen. Andere beim Aufsetzen zu unterstützen, ist ausdrücklich gewollt.

- **Daten immer auf einem Server:** eigener Homeserver oder gemieteter Server, nie nur im Browser. Der Browser-Speicher kann jederzeit verloren gehen, dann wäre der Fortschritt weg.
- **Mehrere Nutzer pro Instanz** von Anfang an, mit Admin-Rolle und Einladungen.
- **Kein Ein-Klick-Installer** für Laien: Irgendjemand muss die Daten hosten.

## Grundprinzipien

1. **Der Fokus liegt auf einem selbst:** keine Vergleiche, keine Ablenkung, kein Druck von außen.
2. **Die Daten gehören dem Nutzer:** selbst gehostet, vollständig exportierbar und löschbar (DSGVO Art. 17 und 20).
3. **Open Source:** Jeder darf Module beisteuern oder eine eigene Instanz für andere betreiben.
4. **Modular:** Jeder Nutzer schaltet nur ein, was er braucht.
5. **Belege vor Behauptungen:** Formeln und Empfehlungen stützen sich auf Studien und nennen ihre Quellen, wie bisher bei beiden Apps.
6. **Keine laufenden Kosten:** Funktionen, die einen bezahlten Dienst bräuchten, kommen nicht in die App.

## Was die App bewusst nicht ist

- **Kein Medizinprodukt:** Die App erfasst und zeigt an, sie stellt keine Diagnosen und gibt keine Therapieempfehlungen.
- **Kein soziales Netzwerk:** keine Bestenlisten, kein Teilen, keine Challenges.
- **Keine Werbung, nichts Kommerzielles:** kein Abo, keine Bezahlschranke, kein Tracking.
- **Keine KI-Funktionen mit Kosten:** Foto-Erkennung oder KI-Coach würden einen kostenpflichtigen Dienst oder eine Grafikkarte brauchen.

Hinweis \[Trainingswissen, nicht geprüft\]: Nach der EU-Medizinprodukteverordnung (MDR) kann Software zum Medizinprodukt werden, wenn sie aus Gesundheitsdaten wie Blutzucker konkrete Diagnose- oder Therapieempfehlungen ableitet. Reines Erfassen und Anzeigen gilt meist als unkritisch. Vor Funktionen wie Insulin- oder Dosishinweisen muss das geprüft werden.

## Umfang der ersten Version

Die erste Version besteht aus dem Kern und zwei Modulen. Es gibt noch keine Bestandsnutzer, deshalb wird alles neu aufgesetzt, ohne Datenmigration. Code aus NutriFree und STRIKES wird übernommen, wo er passt.

| Teil | Inhalt | Herkunft |
| --- | --- | --- |
| Kern | Konten, Rollen, Einladungen, Einrichtung, Gewichtsverlauf, Kalender, Wochenbericht, Urlaubsmodus, Modul-Register, Dashboard, Export und Löschen | neu, teils aus NutriFree |
| Modul Ernährung | Kalorien, Makros, Barcode, Wasser, Plan-Check, Fasten (optional) | NutriFree |
| Modul Bewegung | Übungskatalog, freies Erfassen mit Vorlagen, Live-Stoppuhr, Streaks | Timer-Idee aus STRIKES, sonst neu |

## Module und Datenaustausch

Das Modulsystem ist der Kern des Projekts und sein Alleinstellungsmerkmal: Jeder kann eigene Module beisteuern, etwa für Schlaf, psychische Gesundheit oder andere Tracker.

- **Eigene Daten pro Modul:** Jedes Modul hat seine eigenen Tabellen und liest keine fremden.
- **Austausch über den Kern:** Module veröffentlichen Ereignisse oder Kennzahlen, zum Beispiel „Training beendet, Dauer, geschätzter Verbrauch“. Andere Module können sie abonnieren, wenn der Nutzer das erlaubt.
- **Feste Schnittstelle:** Wie ein Modul sich anmeldet, Daten ablegt und im Menü und auf dem Dashboard erscheint, wird einmal festgelegt und dokumentiert.
- **Besonderer Schutz:** Daten zur Gesundheit, besonders zur psychischen, sind nach DSGVO Art. 9 besonders geschützt. Die strikte Trennung zwischen den Modulen dient genau diesem Schutz.

## Plattformen

Die App wird eine installierbare Web-App für Handy und Browser. Smartwatches, Health Connect und andere Wearables bleiben für später offen, eine Import-Schnittstelle dafür wird eingeplant, aber nicht gebaut.

## Anforderungen an den Kern

Der Kern stellt bereit, was alle Module brauchen: Zugang, Profil, Dashboard, Streaks, Erinnerungen und Datensicherung.

### Zugang und Konten

- Mehrere Nutzer pro Instanz, mit Admin-Rolle.
- Der Admin schaltet zwischen freier Registrierung und Registrierung nur auf Einladung um.
- Empfohlener Betrieb im privaten Netz über Tailscale: Wer nicht im Tailnet ist, erreicht die Instanz nicht. HTTPS kommt über die Tailscale-Zertifikate und ist nötig, damit die App installierbar ist und offline läuft.

### Einrichtung (Onboarding)

Die Einrichtung ist einer der wichtigsten Teile, weil alle Berechnungen auf ihr aufbauen.

- Grunddaten liegen zentral im Profil: Alter, Geschlecht, Größe, Gewicht, Aktivitätsniveau in Beruf und Alltag (ohne gezieltes Training) und Ziel.
- Jedes Modul kann eigene Schritte anhängen, etwa die Sicherheitsfragen bei Ernährung oder das Trainingsniveau bei Bewegung.
- Ändert sich das Gewicht, rechnen alle abhängigen Werte neu.
- Die Einrichtung erklärt, wie man die App auf dem Handy installiert. Auf dem iPhone kommen Erinnerungen erst ab iOS 16.4 an, und nur, wenn die App auf dem Home-Bildschirm liegt.

### Dashboard

1. Ganz oben steht der Fortschritt zum Ziel: „X % erreicht“, „noch X Tage“ und das voraussichtliche Zieldatum (Entscheidung 47).
2. Danach der heutige Tag in dieser Reihenfolge: Streaks, Training, Kalorienbudget, Wasser.
3. Darunter folgt der langfristige Fortschritt: Wochenbericht, Gewichtsverlauf und Wochenschnitt.
4. Jedes Modul kann eigene Kacheln beisteuern und ihre Reihenfolge anmelden. Panels selbst ein- und ausblenden und umsortieren ist eine spätere Idee.

### Streaks und Motivation

Streaks ja, Level und Punkte nach dem üblichen Muster nein. Eine gerissene Streak soll nicht zum Aufgeben verleiten.

| Modul | Was die Streak zählt | Puffer |
| --- | --- | --- |
| Bewegung | Training erledigt | ein Joker-Tag pro Woche |
| Ernährung | Kalorien getrackt, egal ob über oder unter dem Budget | keiner |

Das Kalorienbudget wird im Wochenschnitt bewertet, nicht Tag für Tag. In der App heißt es durchgehend „Kalorien tracken“, nicht „Kalorien zählen“.

Begründung:

- &#91;Belegt\] Gamification steigert die körperliche Aktivität, laut Meta-Analyse randomisierter Studien auch im Vergleich mit gleichwertigen Angeboten ohne Gamification, dort aber in geringerem Maß ([Mazeas et al., JMIR 2022](https://doi.org/10.2196/26779)). Beim Gewichtsverlust ist der Effekt schwächer belegt.
- &#91;Trainingswissen\] Zu Streaks selbst gibt es kaum gute Studien. Ihr Effekt beruht vermutlich auf Verlustaversion.
- &#91;Trainingswissen\] Starre Diätregeln gehen mit mehr Kontrollverlust einher, flexible mit besserem Gewichtsverlust (Arbeiten von Westenhoefer). Daher bewertet die App das Budget im Wochenschnitt.
- &#91;Trainingswissen\] Regelmäßiges Protokollieren gehört zu den stärksten Prädiktoren für Gewichtsverlust ([Burke et al. 2011, J Am Diet Assoc](https://doi.org/10.1016/j.jada.2010.10.008)). Daher zählt die Ernährungs-Streak das Tracken.

### Erinnerungen

- Push-Benachrichtigungen auch bei geschlossener App, zum Beispiel „Du hast heute noch nichts getrackt“.
- Module können eigene Erinnerungen anmelden.

### Datensicherung

- Nächtliche automatische Backups der ganzen Instanz, standardmäßig an. PocketBase bringt das mit, optional mit Upload auf einen externen S3-Speicher.
- Export aller eigenen Daten, Zurücksetzen aller Daten (Konto bleibt) und Löschen des Kontos pro Nutzer (DSGVO Art. 17 und 20).
- Deutlicher Hinweis im Admin-Bereich: Mindestens eine Kopie gehört außerhalb des Home-Servers.

### Aus NutriFree in den Kern

Alles, was auch das Bewegungsmodul braucht, wandert aus NutriFree in den Kern:

- Einrichtung und Profil mit den Körperdaten. Den Rahmen für Sicherheitsfragen stellt der Kern, die Fragen selbst bringt jedes Modul mit: Ernährung etwa zu Essstörungen, Schwangerschaft und Diabetes, Bewegung zu Herz und Gelenken nach dem Vorbild des PAR-Q-Fragebogens.
- Gewichtsverlauf
- Kalender, Wochenbericht und Serien
- Urlaubsmodus, der die Streaks aller Module pausiert
- Erinnerungen, Export und Löschen

## Anforderungen an das Modul Ernährung

Das Modul übernimmt fast alles rund ums Essen aus NutriFree. Neu in der ersten Version sind deutsche Grundlebensmittel. Rezepte und Einkaufslisten folgen später.

### Übernommen aus NutriFree

- Suche mit Autovervollständigung, Barcode-Scan, Schnelleintrag nur mit kcal
- Lebensmitteldaten aus Open Food Facts und USDA, eigene Lebensmittel
- Favoriten, „Wie gestern“, Mahlzeit auf heute kopieren
- Kalorien, Makros, Ballaststoffe, Zucker und Salz; offizieller Nutri-Score für Packungsware
- Ernährungsform und Unverträglichkeiten als Filter in der Suche

### Entscheidungen zu einzelnen Funktionen

| Funktion | Entscheidung |
| --- | --- |
| Fasten | bleibt im Modul, optional, standardmäßig aus. Wird als Werkzeug zum Durchhalten beschrieben, nicht als Beschleuniger |
| Wasser | bleibt im Modul, standardmäßig an. Tagesziel nach EFSA statt 35 ml je kg; nach einem Training nur ein Hinweis, mehr zu trinken (Entscheidung 33) |
| Plan-Check | bleibt im Modul. Schlägt alle 14 Tage ein neues Kalorienziel vor (höchstens ±200 kcal), der Nutzer bestätigt. Rechnet mit dem Trend über alle Wiegewerte, nicht mit einzelnen Werten |
| Blutzucker | vorerst gestrichen, kein Modul geplant (Entscheidung 32) |

Begründung:

- &#91;Trainingswissen\] Intervallfasten führt in Meta-Analysen im Mittel zu ähnlichem Gewichtsverlust wie ein gleich großes tägliches Kaloriendefizit, ohne zusätzlichen Vorteil.
- &#91;Trainingswissen\] Die EFSA nennt als angemessene Gesamtwasserzufuhr etwa 2,0 l pro Tag für Frauen und 2,5 l für Männer, davon rund 20 % aus Lebensmitteln. Für die Regel von 35 ml je kg ist keine belastbare Quelle bekannt.
- &#91;Trainingswissen\] Der Energiebedarf sinkt beim Abnehmen, deshalb muss das Kalorienziel mitwandern.
- &#91;Belegt\] Der bestehende Plan-Check rechnet bereits mit einer Ausgleichsgeraden über mindestens 4 Wiegewerte und 14 Tage (`web/src/lib/plan.ts`).

### Neu in der ersten Version

- **Deutsche Grundlebensmittel** aus dem Bundeslebensmittelschlüssel (BLS) 4.0 des Max Rubner-Instituts, seit Version 4.0 kostenfrei, ausdrücklich auch für App- und Softwareentwicklung (`docs/datenquellen.md`). Die Daten liegen umgewandelt im Repo und kommen beim Start von selbst in den Katalog (Entscheidung 50, ersetzt diesen Teil von Entscheidung 31).
- **Rezepte in der App:** zurückgestellt, kommen nach der ersten Version. Das Backend von NutriFree kann sie schon und dient als Vorlage.

### Später

Mikronährstoffe, Ziel-Vorlagen (zum Beispiel High Protein), Ernährungsplan-Vorlagen, Einkaufsliste und Meal Prep, Mehrsprachigkeit, Nutri-Score für eigene Lebensmittel und Rezepte.

### Datenquellen

Alle Lebensmitteldaten stammen aus offenen Quellen: Open Food Facts (ODbL), USDA FoodData Central (gemeinfrei) und der BLS, sobald seine Lizenz geklärt ist. Jede neue Quelle wird vor der Aufnahme auf ihre Lizenz geprüft.

## Anforderungen an das Modul Bewegung

Das Modul ist ein Tracker, kein Trainingsplaner: Es hält fest, was du gemacht hast, so wie das Ernährungsmodul festhält, was du gegessen hast. Es empfiehlt und bewertet keine Übungen. Welche Übungen passen, entscheidet jeder selbst.

### Übungskatalog

- Aufgebaut wie die Lebensmitteldatenbank: Übungen suchen oder eigene anlegen.
- Schwerpunkt der ersten Version: Training zu Hause mit eigenem Körpergewicht und Ergometer.
- Kraftübungen werden mit Sätzen und Wiederholungen oder Haltedauer erfasst, Ausdauer mit Dauer und Intensität.
- Keine Evidenzprüfung pro Übung, weil die App nichts empfiehlt.

### Freies Erfassen

Bewegung funktioniert wie Ernährung: Man trägt ein, was man gemacht hat, die App wertet aus. Es gibt keine Anleitungen und keine Abläufe (Entscheidung 46).

- Training mit Übung, Dauer und Intensität aus einer Liste eintragen; bei Kraftübungen optional Sätze und Wiederholungen oder Haltedauer, bei Übungen mit Dauer optional Strecke und mittlere Leistung (Watt).
- Vorlagen für den Einstieg, etwa „Rudergerät 20 min“: Ein Tipp füllt das Formular vor, alles bleibt änderbar. Sie sind eine Abkürzung, keine Empfehlung.

### Live-Stoppuhr

1. Für Training mit Zeit (Ergometer, Rudern, Laufen …): Übung wählen, die Uhr startet. Sie füllt den ganzen Bildschirm, wo der Browser es erlaubt im echten Vollbild. Es gibt kein Ziel; sie läuft, so lange man will. Start, Pause, Stopp.
2. Ringe füllen sich bei 5, 10, 15, 25, 40 und 60 Minuten; ist einer voll, kommt der nächste dazu. Nach 60 Minuten läuft die Uhr weiter.
3. Vor dem Start 10 Sekunden Warm-up: Countdown, die Ringe bauen sich auf, man macht sich bereit (überspringbar).
4. Alle 5 Minuten feuert die App an, angelehnt an Spielautomaten: Lichter, Glitzern, hochzählende Minuten, ein Balken, der sich füllt, Klingeln und Vibration, wo der Browser sie kann, und ein Spruch, der jedes Mal wechselt. Bei einer Etappe (volle Ringe) und beim Jackpot nach 60 Minuten mehr Effekt, manchmal ein Bonus als Überraschung. In den 30 Sekunden davor pulsiert der Ring. Die Karte verschwindet nach 7 Sekunden von selbst. Kein Einsatz, kein Verlust. Ton abschaltbar.
5. Bei Stopp: Minuten prüfen, Stufe wählen, optional Strecke und Watt nachtragen, dann landet das Training im Protokoll.
6. Die Zeit läuft über Zeitstempel: Sperrbildschirm, Tab-Wechsel oder Neuladen verlieren keine Zeit.

### Ziel, Streak und Verbrauch

- Das Ziel setzt jeder selbst, zum Beispiel drei Trainings pro Woche. Streak und Joker-Tag richten sich danach.
- Der Verbrauch wird über MET-Werte aus dem Compendium of Physical Activities geschätzt und an das Ernährungsmodul gemeldet. Weil die Schätzung grob ist, fließt nur ein Teil davon ins Kalorienbudget zurück. Standardmäßig sind es 50 %, einstellbar von 0 bis 100 % (Architekturentscheidung 4).

### Aus STRIKES nicht übernommen

| Funktion | Grund |
| --- | --- |
| feste Routine nach dem Otago-Programm | das Modul plant nicht und leitet nicht an (Entscheidung 46) |
| Kugelhantel-Block | gestrichen |
| animierte Figuren | gestrichen |
| Töne und Ansagen | Sprachansagen gestrichen; ein einfacher Piepton beim Wechsel bleibt (Web-Apps können auf dem iPhone nicht vibrieren) |
| Mini-Modus | der Joker-Tag und das selbst gesetzte Wochenziel decken schlechte Tage ab |
| XP, Level, Erfolge | Kern-Entscheidung: Streaks statt Level |

## Design

Das Design „2027“ ist eigenständig (Entscheidung 42); es löste den NutriFree-Stil mit Catppuccin ab. Alle Werte liegen als Design-Tokens in `web/src/app.css`.

- **Farben:** nur dunkel. Fast schwarzer Grund, darauf satte Bereichsfarben: Ernährung Orange, Bewegung Limette, Wasser Cyan, Streaks Gelb, Gewicht Violett. Markenfarbe ist das Pink des Logos.
- **Schrift:** nur Systemschriften, keine eingebundenen oder externen Fonts. Wichtige Zahlen stehen groß und fett.
- **Aufbau:** Kopfzeile mit Datum und Abgleich-Status, „Heute“ mit Wochenleiste und Kachelraster, sonst Karten, Navigation als Leiste unten, Inhalt höchstens 640 px breit. Ein Knopf „Eintragen“ auf der Startseite führt zum gewählten Bereich.
- **Darstellung von Fortschritt:** als Balken, nicht als Ring, weil Längen genauer gelesen werden als Winkel.
- **Bedienung:** große Touch-Flächen (mindestens 56 px für Hauptknöpfe, 44 px für kleine), sichtbarer Fokus-Rahmen, Kontrast nach WCAG 2.2 AA (Text 4,5:1, Rahmen von Bedienelementen 3:1).
- **Gestaltungsgrundlagen im Kern:** Farben, Abstände, Radien und Grundbausteine (Karte, Knopf, Chip, Hinweis, Label) liegen als CSS-Variablen und Komponenten im Kern. Module nutzen nur diese und bringen keine eigenen Farben außerhalb der Palette mit.
- **Akzentfarbe pro Modul** aus der Palette, damit man auf dem Dashboard sofort sieht, welche Kachel wohin gehört. Eine Kachel kann eine eigene Farbe anmelden, etwa Wasser in Ernährung.
- **Makro-Farben:** Kalorien Orange, Eiweiß Blau, Fett Gelb, Kohlenhydrate Türkis.
- **Logo:** ein Herz aus sieben Balken, einer je Wochentag.

## Architektur

Zero to Hero Health entsteht in einem neuen Repo auf dem Unterbau von NutriFree. Module sind Ordner im Repo, tauschen Daten nur über Kennzahlen des Kerns aus, und der Code steht unter AGPL-3.0.

### Architekturentscheidungen

| Nr. | Entscheidung | Begründung |
| --- | --- | --- |
| 1 | Unterbau: PocketBase, Svelte 5, TypeScript, Docker | läuft und ist getestet in NutriFree, schlank genug für einen Homeserver |
| 2 | Module liegen als Ordner im Repo und werden beim Bauen eingebunden; der Admin schaltet sie an oder aus. Neue Module kommen per Pull Request oder Fork | fremder Code kommt nur geprüft auf den Server; nachinstallierbare Plugins könnten an alle Gesundheitsdaten und bringt PocketBase nicht mit |
| 3 | Datenaustausch nur über eine Kennzahlen-Tabelle im Kern (Nutzer, Datum, Kennzahl, Wert, Einheit, Quellmodul). Jedes Modul erklärt, was es liefert und liest; der Nutzer sieht und steuert das in den Einstellungen | Module bleiben getrennt, einfach zu bauen, funktioniert offline; Echtzeit-Ereignisse sind nicht nötig |
| 4 | Aktivitätsniveau in der Einrichtung nur für Beruf und Alltag; Training kommt nur über das Bewegungsmodul. 50 % des geschätzten Verbrauchs fließen ins Kalorienbudget, einstellbar 0 bis 100 % | verhindert doppeltes Zählen; MET-Schätzungen sind ungenau, der Plan-Check korrigiert über den echten Gewichtsverlauf |
| 5 | Neues Repo statt Umbenennung von NutriFree; NutriFree und STRIKES werden archiviert, mit Hinweis auf das neue Projekt. Code und CI werden gezielt übernommen | sauberer Neustart |
| 6 | Lizenz AGPL-3.0 | wer die App verändert und als Dienst anbietet, muss den Code veröffentlichen; kein geschlossenes Bezahlangebot auf Basis des Projekts |
| 7 | Verbindlich ist `docs/plan.md` im Repo | das Projekt ist Open Source; ein privates Dokument können Mitwirkende nicht öffnen |
| 8 | Kennzahl-Schlüssel tragen den Modulnamen (`bewegung.verbrauch_kcal`). Ein Hook im Kern lehnt Kennzahlen ab, die kein Modul angemeldet hat oder deren Schlüssel nicht zu `source_module` passt. Die Zuordnung Modul zu Kennzahl ist eine Code-Konvention, keine Sicherheitsgrenze | alle Module laufen in derselben App mit demselben Login, der Server kann den Absender nicht unterscheiden; Module kommen nur geprüft per Pull Request ins Repo (Entscheidung 2), es geht um Fehler, nicht um Angriffe |
| 9 | Module werden auf zwei Ebenen geschaltet: Der Admin legt fest, welche Module es auf der Instanz gibt; jeder Nutzer schaltet davon ein, was er braucht. Admin-Ebene in Etappe 1, Nutzer-Ebene in Etappe 2 mit dem Profil | verbindet Entscheidung 2 mit Grundprinzip 4 |

Zu Entscheidung 4: \[Nicht verifizierbar\] Für genau 50 % ist keine Studie bekannt; das ist ein vorsichtiger Startwert. \[Trainingswissen\] MET-Werte sind für einzelne Personen ungenau, und der eigene Trainingsverbrauch wird eher überschätzt.

### Regeln für den Code

- Tabellen tragen ein Präfix pro Modul: `core_`, `ernaehrung_`, `bewegung_`.
- Ein Modul greift nie auf Tabellen eines anderen Moduls zu.
- Die App bleibt offline-fähig und gleicht ab, sobald der Server erreichbar ist.
- Jedes Modul bringt eigene Tests mit; die CI prüft Typen, Unit-Tests, Browser-Tests und das Docker-Image.
- Code, den beide Altprojekte beisteuern, wird unter AGPL-3.0 übernommen. Beide stammen vom selben Urheber. \[Trainingswissen, keine Rechtsberatung\]

## Fahrplan

Gebaut wird in sechs Etappen; jede endet mit einem lauffähigen Stand und grünen Tests. Nach Etappe 3 nutzt der Entwickler die App selbst täglich und schaltet NutriFree ab. Version 1.0 für andere kommt nach Etappe 5.

1. **Gerüst:** neues Repo, AGPL-3.0, Docker, CI, leeres Modul-Register, Kennzahlen-Tabelle. Ergebnis: leere App mit Anmeldung.
2. **Kern:** Konten und Einladungen, Einrichtung, Profil mit Modulwahl pro Nutzer, Gewichtsverlauf, Dashboard-Rahmen, Export und Löschen, nächtliche Backups.
3. **Ernährung:** Umzug aus NutriFree: Suche, Barcode, Open Food Facts, USDA, eigene Lebensmittel, Einträge, Wasser, Plan-Check, Fasten. Ergebnis: erster Stand für den täglichen Eigengebrauch.
4. **Bewegung:** Übungskatalog, freies Erfassen, eigene Abläufe mit Timer und Piepton, Verbrauch als Kennzahl fürs Kalorienbudget. (Abläufe später durch Vorlagen und Live-Stoppuhr ersetzt, Entscheidung 46.)
5. **Motivation und Alltag:** Streaks mit Joker-Tag, Kalender, Wochenbericht, Urlaubsmodus, Push-Erinnerungen. Ergebnis: Version 1.0; NutriFree und STRIKES werden archiviert.
6. **Ergänzungen:** (BLS-Import ist mit Etappe 3 vorgezogen, Entscheidung 31.)

Nach Version 1.0, ohne feste Reihenfolge: Rezepte, Einkaufsliste und Meal Prep, Mikronährstoffe, Vorlagen, Mehrsprachigkeit, Fortschrittskreise im Dashboard (Fortschritt als Ring wie im Logo, Idee aus dem Alphatest, noch nicht geplant).

Jede Etappe bekommt vor dem Start Abnahmekriterien in `docs/etappen.md` im Repo; die für Etappe 1 stehen fest. Regeln fürs Bauen stehen in `CLAUDE.md` im Repo.

## Offene Punkte und nächste Schritte

- [ ] **Name** der Plattform festlegen, vor dem Umbau, damit nur einmal umbenannt wird. Entschieden: Zero to Hero Health, passend zu den anderen Zero-to-Hero-Projekten. Eine App mit dem Namen gibt es nicht; ein eBay-Händler für Fitnesszubehör nutzt ihn. Die Markenregister (DPMA, EUIPO) sind nicht geprüft
- [ ] Entschieden: Die Module legen ihre bisherigen Namen (Nutri, Strikes) ab und heißen Ernährung und Bewegung.
- [ ] **Anforderungen** für Kern, Ernährung und Bewegung festhalten
- [ ] **Architektur:** Grundentscheidungen stehen; offen sind die genaue Beschreibungsdatei eines Moduls und das Datenmodell
- [ ] **Fahrplan** steht (sechs Etappen); nächster Schritt ist Etappe 1, das Gerüst

### Vor den einzelnen Etappen zu klären

| Vor Etappe | Punkt |
| --- | --- |
| 3 | ~~Rechenweg bei „keine Angabe“ zum Geschlecht~~ entfällt: nur weiblich oder männlich (Entscheidung 23) |
| 3 | ~~Eigene Daten aus NutriFree übernehmen?~~ Nein, dort liegen keine echten Einträge (Entscheidung 22) |
| 4 | ~~Quelle für den Übungskatalog und die MET-Werte samt Lizenz~~ geprüft: MET-Werte aus dem Compendium 2024, eigener Startkatalog; wger erst nach Prüfung je Eintrag (`docs/datenquellen.md`) |
| 5 | Push-Erinnerungen: Web-Push braucht VAPID-Schlüssel und verschlüsselte Nachrichten. Prüfen, ob PocketBase-Hooks das können oder ob ein kleiner Zusatzdienst nötig ist |
| 5 | Datenschutzhinweis und Haftungshinweis in der App; Vorlage für Betreiber, die eine Instanz für andere öffnen (Gesundheitsdaten nach DSGVO Art. 9) |
| 6 | Lizenz des Bundeslebensmittelschlüssels |

### Technische Stolperfallen

- **Tage immer in Ortszeit:** Streaks, Tagesbudget und Kennzahlen hängen am lokalen Kalendertag, nie an UTC. Sonst reißen Streaks um Mitternacht falsch.
- **Zwei Arten Admin:** Der PocketBase-Superuser betreibt den Server (`/_/`), die Rolle `admin` in der App verwaltet Nutzer und Module. Beides nicht vermischen.
- **Texte zentral halten:** Mehrsprachigkeit kommt später; Oberflächentexte deshalb nicht über den Code verstreuen, sondern pro Modul an einer Stelle sammeln.
