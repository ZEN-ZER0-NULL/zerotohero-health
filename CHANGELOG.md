# Änderungen

Alle wichtigen Änderungen an Zero to Hero Health. Die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## Unveröffentlicht

### Geändert
- Ernährung: Die Einrichtung fragt keine Unverträglichkeiten mehr ab. Sie stehen auf der Seite Ernährung und filtern dort weiter die Suche.
- Neues Logo: außen ein grüner Ring aus sieben Segmenten (Wochentage), innen zwei Fortschrittsringe in Pfirsich und Blau, in der Mitte ein rosa Herz.
- Neues Design: dunkel und gradlinig, mit zentralen Design-Tokens. Karten hängen abwechselnd am linken und rechten Rand und tragen einen Akzentrahmen in der Farbe ihres Moduls. Das Kalorienbudget auf der Startseite zeigt einen Balken. Logo, Navigation und Abgleich-Status sitzen zusammen in einem Dock unten. Eingabefelder haben stärkere Rahmen. Markenfarbe ist das Rosa aus dem Logo.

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
