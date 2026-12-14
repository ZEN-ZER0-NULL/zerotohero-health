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

**Entwurf, noch nicht freigegeben.** Etappe 2 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist. Ergebnis: Ein Nutzer richtet sich ein, trägt sein Gewicht ein, sieht den Verlauf, wählt seine Module und kann alle Daten exportieren oder sein Konto löschen. Die Instanz sichert sich jede Nacht selbst.

### Vor dem Start zu klären

Die Punkte unten sind nach der jeweils empfohlenen Antwort formuliert. Nach der Freigabe kommen sie als Entscheidungen in `docs/entscheidungen.md`.

| Nr. | Frage | Empfehlung |
| --- | --- | --- |
| A | Wo liegt der Schalter zwischen freier Registrierung und Registrierung nur auf Einladung? | In der App, Admin-Einstellung in `core_settings`. `ZTH_OPEN_SIGNUP` gilt nur noch als Startwert einer neuen Instanz |
| B | Wie dürfen Module Kern-Daten lesen? | Module lesen das Profil (Körperdaten, Ziel) über eine Funktion des Kerns und das Gewicht als Kennzahl `core.gewicht_kg`. Tabellen des Kerns lesen sie nicht direkt. `core` liefert Kennzahlen wie ein Modul |
| C | Alter oder Geburtsdatum? | Geburtsjahr. Reicht für die Bedarfsformeln und speichert weniger |
| D | Welche Angaben zum Geschlecht? | „weiblich“, „männlich“ und „keine Angabe“. Die Bedarfsformeln brauchen eins der ersten beiden; bei „keine Angabe“ muss jedes Modul erklären, wie es rechnet, oder nach dem Wert für die Berechnung fragen |
| E | Wer berechnet den Kalorienbedarf? | Das Modul Ernährung (Etappe 3). Der Kern speichert nur die Grunddaten und das Ziel |
| F | Wie funktionieren Export und Löschen für Module, die es noch nicht gibt? | Regel: Jede Tabelle mit Nutzerdaten hat ein Feld `user` mit `cascadeDelete`. Der Export sammelt alle diese Tabellen automatisch; Module müssen dafür nichts tun |
| G | Was heißt offline für Etappe 2? | Gewichtseinträge und Profiländerungen landen zuerst auf dem Gerät (IndexedDB) und werden abgeglichen, sobald der Server erreichbar ist. Diese Warteschlange baut der Kern, die Module nutzen sie später mit |

### Konten und Einladungen
- [ ] Admin schaltet in der App zwischen freier Registrierung und nur auf Einladung um; der Server hält sich daran (Test)
- [ ] Admin erstellt Einladungslinks: einmalig nutzbar, mit Ablaufdatum (Standard 7 Tage), widerrufbar
- [ ] Mit gültiger Einladung ist die Registrierung auch bei geschlossener Anmeldung möglich; abgelaufene, benutzte oder widerrufene Einladungen werden abgelehnt (Test)
- [ ] Admin sieht die Konten der Instanz und ändert Rollen in der App. Der letzte Admin kann sich die Rolle nicht selbst nehmen (Test)

### Einrichtung und Profil
- [ ] Nach der ersten Anmeldung führt die Einrichtung durch: Geburtsjahr, Geschlecht, Größe, aktuelles Gewicht, Aktivitätsniveau in Beruf und Alltag (ohne Training), Ziel (abnehmen, halten, zunehmen; Zielgewicht optional)
- [ ] Eingaben mit Grenzen geprüft, auf dem Server und in der App (Test)
- [ ] Module hängen eigene Schritte an die Einrichtung an (Feld `onboarding` in der Modulbeschreibung). Der Kern stellt dafür einen Rahmen für Sicherheitsfragen mit Ja/Nein-Antworten und Hinweistext bereit. Unit-Test mit dem Testmodul
- [ ] Die Einrichtung erklärt das Installieren auf dem Handy, mit Hinweis auf iOS 16.4 und den Home-Bildschirm
- [ ] Profil: alle Angaben änderbar; die Einrichtung lässt sich erneut starten
- [ ] Modulwahl pro Nutzer: Jeder schaltet die Module ein, die der Admin für die Instanz freigegeben hat. Abgewählte Module erscheinen nicht im Menü und nicht auf dem Dashboard (Test, Entscheidung 9)
- [ ] Profilfelder sind nur für die eigene Person lesbar und änderbar (Test mit zwei Nutzern)

### Gewichtsverlauf
- [ ] Tabelle `core_weights` (user, date, weight_kg), ein Wert pro Tag, nur für die eigene Person (Test mit zwei Nutzern)
- [ ] Gewicht eintragen, ändern, löschen; Datum als lokaler Kalendertag (Regel 12, Test über Mitternacht in einer anderen Zeitzone)
- [ ] Verlauf als Diagramm mit Wochenschnitt; Formel und Quelle in `docs/berechnungen.md`
- [ ] Jeder Eintrag aktualisiert die Kennzahl `core.gewicht_kg` für den Tag, damit Module neu rechnen können (Test)
- [ ] Offline eingetragenes Gewicht erscheint sofort und wird nach dem Abgleich auf dem Server gespeichert (Browser-Test)

### Dashboard
- [ ] Oben „Heute“, darunter „Fortschritt“ mit Gewichtsverlauf und Wochenschnitt, danach die Kacheln der Module (Reihenfolge nach Plan)
- [ ] Ohne Gewichtseinträge zeigt „Fortschritt“ einen Hinweis zum ersten Eintrag

### Export und Löschen
- [ ] Nutzer laden alle eigenen Daten als JSON herunter: Profil und alle Tabellen mit Feld `user`, auch die von Modulen (Test mit einer Modul-Tabelle)
- [ ] Der Export enthält keine Daten anderer Nutzer und keine Passwort-Hashes (Test)
- [ ] Konto löschen mit Bestätigung entfernt alle Daten der Person in allen Tabellen (Test)
- [ ] Prüfung beim Start: Jede Tabelle mit Feld `user` hat `cascadeDelete` und Regeln nur für die eigene Person; sonst Fehler (Test)

### Datensicherung
- [ ] Nächtliche Backups der ganzen Instanz sind ab der ersten Migration an (PocketBase-Backups, Zeitplan `0 3 * * *`, die letzten 7 bleiben). Ob PocketBase den Zeitplan in UTC oder Ortszeit ausführt, wird geprüft und in der README genannt
- [ ] Optional Upload auf S3, über Einstellungen in `.env` (`ZTH_BACKUP_S3_*`)
- [ ] Admin-Bereich der App zeigt das letzte Backup und den Hinweis, dass mindestens eine Kopie außerhalb des Servers liegen muss
- [ ] README beschreibt, wie man ein Backup wiederherstellt

### Offline
- [ ] Warteschlange im Kern: Änderungen landen in IndexedDB und werden in der richtigen Reihenfolge abgeglichen; Status in der Kopfzeile („Synchron“, „n wartend“, „Offline“)
- [ ] Konflikte: Der zuletzt geänderte Wert gewinnt; Unit-Test
- [ ] Abmelden löscht die lokalen Daten der Person auf dem Gerät; warten noch Änderungen, warnt die App vorher (Browser-Test)
