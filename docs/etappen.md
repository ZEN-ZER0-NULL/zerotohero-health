# Abnahmekriterien

## Etappe 1: Gerüst

Etappe 1 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist.

### Repo
- [x] `LICENSE` mit AGPL-3.0, `package.json` mit `"license": "AGPL-3.0-only"`
- [x] `README.md` auf Deutsch: Zweck, Stand, Selbst hosten, Entwicklung, Lizenz
- [x] `CLAUDE.md`, `docs/plan.md`, `docs/entscheidungen.md` mit den Entscheidungen aus dem Plan, `docs/etappen.md`
- [ ] `.env.example` mit allen Einstellungen (Präfix `ZTH_`), `.gitignore`, `.dockerignore`

### Betrieb
- [x] `docker compose up -d --build` startet die App auf `127.0.0.1:8090`
- [x] `GET /api/health` antwortet mit 200, die Startseite lädt, das Manifest heißt „Zero to Hero Health“ (Startseite vorerst Platzhalter)
- [x] Daten liegen in `./data`, der Container läuft nicht als root

### Konten
- [ ] Konto anlegen, anmelden, abmelden in der App
- [x] Feld `role` am Nutzer (`user` oder `admin`); nur ein Admin kann Rollen ändern
- [x] `ZTH_OPEN_SIGNUP=false` sperrt die freie Registrierung (Test)

### Modul-Register
- [ ] Typ für die Modulbeschreibung (mindestens: id, Name, Version, Menüeintrag, Dashboard-Kacheln, gelieferte und gelesene Kennzahlen)
- [ ] Register lädt alle Module aus `modules/` beim Bauen und prüft ihre Beschreibung (doppelte id, gelesene Kennzahl, die kein Modul liefert, Schlüssel ohne eigenen Modulnamen → Fehler beim Bauen)
- [ ] Ohne Module zeigt das Dashboard einen leeren Zustand
- [ ] Unit-Test mit einem Testmodul: erscheint im Menü und auf dem Dashboard
- [ ] Admin legt fest, welche Module auf der Instanz verfügbar sind; ein abgeschaltetes Modul erscheint weder im Menü noch auf dem Dashboard (Test). Das Ein- und Ausschalten pro Nutzer folgt in Etappe 2 (Entscheidung 9)

### Kennzahlen
- [x] Tabelle `core_metrics` (user, date, key, value, unit, source_module)
- [x] Test mit zwei Nutzern: B sieht und ändert keine Kennzahlen von A
- [ ] Kennzahl-Schlüssel tragen den Modulnamen (`modul.kennzahl`). Ein Hook lehnt Kennzahlen ab, die kein Modul in seiner Beschreibung anmeldet, oder deren Schlüssel nicht zu `source_module` passt (Test). Code-Konvention, keine Sicherheitsgrenze (Entscheidung 8)

### Offline und Datenschutz
- [ ] Service Worker: die App startet ohne Netz (Browser-Test)
- [ ] Browser-Test: Die Seite fragt keine fremden Server an, setzt keine Cookies von Dritten

### CI
- [ ] GitHub Actions: Typprüfung, Unit-Tests, Backend-Tests gegen echte PocketBase, Browser-Tests, Docker-Build mit Start und Health-Check
