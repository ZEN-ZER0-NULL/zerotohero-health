# Änderungen

Alle wichtigen Änderungen an Zero to Hero Health. Die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## 1.1.0-alpha.1 – Alphatest (unveröffentlicht)

Vorabversion für den Alpha-Test. Die Nummer folgt Semantic Versioning: `1.1.0` ist die nächste Version nach 1.0.0 mit neuen Funktionen, `-alpha.1` kennzeichnet den ersten Alpha-Stand davon. Weitere Alpha-Stände zählen hoch (`-alpha.2`), danach folgen bei Bedarf `-beta.1` und die fertige `1.1.0`.

### Neu
- Alle Daten zurücksetzen: Unter Konto > Deine Daten löschst du alle Einträge und Einstellungen, behältst aber dein Konto. Danach startet die Einrichtung neu. Bestätigt wird mit der eigenen E-Mail.
- Versionsnummer mit Status: Unter Konto steht jetzt „Zero to Hero Health 1.1.0-alpha.1 · Alpha“.
- Zieldatum: Beim Abnehmen gibst du in der Einrichtung dein tägliches Kaloriendefizit ein (Vorgabe oder eigene Zahl) und siehst sofort, wann du dein Wunschgewicht voraussichtlich erreichst. Auf der Seite Ernährung lässt es sich ändern.
- Dashboard: Ganz oben steht jetzt dein Fortschritt zum Ziel, mit „X % erreicht“, „noch X Tage“ und dem Zieldatum. Danach folgen Streaks, Training, Kalorienbudget und Wasser.
- Ernährung: Selbst gekochte Gerichte. Zutaten roh eintragen, nach dem Kochen das fertige Gericht wiegen, die App rechnet die Werte je 100 g. Danach nur noch die eigene Portion in Gramm eintragen. Gerichte bleiben gespeichert und lassen sich wieder eintragen.
- Ernährung: Lob für Selbstgekochtes. Topf-Abzeichen im Tagesprotokoll, ein kurzer wechselnder Satz beim Eintragen und die Koch-Serie (Tage in Folge mit Selbstgekochtem) unter Streaks. Der Wochenbericht zeigt die Tage mit Selbstgekochtem.

### Geändert
- Ernährung: Die Lebensmittelsuche findet wieder etwas. Gut 7.100 deutsche Grundlebensmittel aus dem Bundeslebensmittelschlüssel (BLS 4.0) sind mitgeliefert und landen beim Start von selbst im Katalog. Weitere Quellen (neuerer BLS, USDA) gehen über den Ordner `katalog/`. Findet die Suche nichts, sucht der Knopf „Bei Open Food Facts suchen“ dort nach Markenprodukten, über den eigenen Server.
- Bewegung: Die Live-Stoppuhr füllt beim Tracken den ganzen Bildschirm.
- Bewegung: Training tracken statt anleiten. Die Abläufe mit geführtem Timer sind weg. Neu sind Vorlagen zum schnellen Eintragen und eine Live-Stoppuhr für Ergometer, Rudern und Co.: Nach 10 Sekunden Warm-up läuft sie offen, Ringe füllen sich bis zur Stunde, alle 5 Minuten gibt es einen Anfeuer-Moment im Automaten-Stil mit wechselndem Spruch, Etappen und Jackpot. Am Ende lassen sich Strecke und Watt nachtragen.
- Ernährung: Eigene Lebensmittel lassen sich je Portion eintragen, etwa für ein selbst gekochtes Gericht. Die App rechnet die Werte auf 100 g um. Werte von der Verpackung gehen weiter je 100 g.
- Ernährung: Die Einrichtung fragt keine Unverträglichkeiten mehr ab. Sie stehen auf der Seite Ernährung und filtern dort weiter die Suche.
- Neues Design: fast schwarzer Grund mit satten Farben je Bereich, große Zahlen und ein Kachelraster unter „Heute“. Dazu eine Wochenleiste mit den getrackten Tagen und ein Knopf „Eintragen“, der direkt zum Bereich führt. Die Kopfzeile zeigt nur Datum und Abgleich.
- Neues Logo: ein Herz aus sieben Balken, einer je Wochentag.

### Behoben
- Ernährung: Wer auf der Seite Ernährung speicherte, bevor die Einstellungen geladen waren, bekam manchmal „Bitte eine Ernährungsform wählen“. Jetzt werden unberührte Felder erst mit den gespeicherten Werten gefüllt.
- Ernährung: Budget und Ziel auf dem Dashboard folgen einem neu eingetragenen Gewicht nach dem Abgleich, ohne Neuladen.
- Wochenbericht und Kalender: Nach dem Öffnen blieb manchmal ein alter Teilstand der Kennzahlen stehen, bis der Abgleich mit dem Server fertig war. Die Kennzahlen kommen jetzt in einer Anfrage, und das Lesen vom Gerät wartet nicht mehr auf den Server.

## 1.0.0 – 2026-12-14

Erste Version für den Alltag. Grundlage sind die Etappen 1 bis 5 aus [`docs/etappen.md`](docs/etappen.md).

### Kern
- Selbst gehostet: ein Docker-Container mit PocketBase, Daten in `./data`, nächtliche Backups, optional auf S3
- Konten mit Rollen (Admin, Nutzer), freie Registrierung oder Einladungslinks
- Einrichtung mit Haftungshinweis, Profil, Gewicht, Ziel und Modulwahl
- Installierbare Web-App, offline zuerst: Einträge landen auf dem Gerät und werden abgeglichen, die letzte Änderung gewinnt
- Dashboard „Heute“, Gewichtsverlauf, Export aller Daten als JSON, Konto löschen
- Streaks: Tage in Folge (Ernährung), Wochen mit erreichtem Wochenziel und Joker (Bewegung)
- Urlaubsmodus: pausiert Streaks und Erinnerungen
- Kalender mit Tagesdetails und Wochenbericht, beschreibend statt wertend
- Erinnerungen per Web Push: standardmäßig aus, nur wenn am Tag noch nichts eingetragen ist, Signatur ohne Zusatzdienst
- Seite „Datenschutz“ mit Betreiber-Kontakt, Vorlage für Betreiber in [`docs/betrieb.md`](docs/betrieb.md)
- Module als Ordner im Repo, Austausch nur über Kennzahlen des Kerns

### Ernährung
- Kalorien tracken mit Suche, Barcode (Open Food Facts über den eigenen Server), USDA, BLS und eigenen Lebensmitteln
- Tagesbudget nach Ziel und Tempo, Makros, Plan-Check gegen den echten Gewichtsverlauf
- Wasser und Fasten (optional), Erinnerungen an Kalorien und Wasser

### Bewegung
- Übungskatalog mit MET-Werten aus dem Compendium 2024, eigene Übungen
- Training frei erfassen, eigene Abläufe mit Timer und Piepton, Wochenziel
- Geschätzter Verbrauch erhöht das Budget in Ernährung anteilig, Erinnerung an das Training

### Betrieb
- Update von Etappe 4: Migrationen übernehmen alle Daten (Migrationstest in Backend und Docker-Job der CI)
- Neue Umgebungsvariablen: `ZTH_PUSH_CONTACT`, `ZTH_PUSH_HOSTS` (siehe `.env.example`)
