# Abnahmekriterien

## Etappe 1: Gerüst

Etappe 1 ist fertig, wenn alle Punkte erfüllt sind und die CI grün ist.

### Repo
- [ ] `LICENSE` mit AGPL-3.0, `package.json` mit `"license": "AGPL-3.0-only"`
- [ ] `README.md` auf Deutsch: Zweck, Stand, Selbst hosten, Entwicklung, Lizenz
- [ ] `CLAUDE.md`, `docs/entscheidungen.md` mit den sechs Entscheidungen aus dem Plan, `docs/etappen.md`
- [ ] `.env.example` mit allen Einstellungen (Präfix `ZTH_`), `.gitignore`, `.dockerignore`

### Betrieb
- [ ] `docker compose up -d --build` startet die App auf `127.0.0.1:8090`
- [ ] `GET /api/health` antwortet mit 200, die Startseite lädt, das Manifest heißt „Zero to Hero Health“
- [ ] Daten liegen in `./data`, der Container läuft nicht als root

### Konten
- [ ] Konto anlegen, anmelden, abmelden in der App
- [ ] Feld `role` am Nutzer (`user` oder `admin`); nur ein Admin kann Rollen ändern
- [ ] `ZTH_OPEN_SIGNUP=false` sperrt die freie Registrierung (Test)

### Modul-Register
- [ ] Typ für die Modulbeschreibung (mindestens: id, Name, Version, Menüeintrag, Dashboard-Kacheln, gelieferte und gelesene Kennzahlen)
- [ ] Register lädt alle Module aus `modules/` beim Bauen und prüft ihre Beschreibung (doppelte id, unbekannte Kennzahl → Fehler beim Bauen)
- [ ] Ohne Module zeigt das Dashboard einen leeren Zustand
- [ ] Unit-Test mit einem Testmodul: erscheint im Menü und auf dem Dashboard
- [ ] Admin kann ein Modul für die Instanz an- und ausschalten (Test)

### Kennzahlen
- [ ] Tabelle `core_metrics` (user, date, key, value, unit, source_module)
- [ ] Test mit zwei Nutzern: B sieht und ändert keine Kennzahlen von A
- [ ] Ein Modul kann nur Kennzahlen unter seiner eigenen `source_module` schreiben (Test)

### Offline und Datenschutz
- [ ] Service Worker: die App startet ohne Netz (Browser-Test)
- [ ] Browser-Test: Die Seite fragt keine fremden Server an, setzt keine Cookies von Dritten

### CI
- [ ] GitHub Actions: Typprüfung, Unit-Tests, Backend-Tests gegen echte PocketBase, Browser-Tests, Docker-Build mit Start und Health-Check
