# Zero to Hero Health

Eine quelloffene, selbst gehostete Gesundheitsplattform aus Modulen. Die ersten Module sind Ernährung und Bewegung.

## Zweck

Die App hilft dabei, das eigene Gewicht, die Ernährung und die Bewegung zu tracken, ohne Abo, ohne Werbung und ohne Tracking. Die Daten liegen auf dem eigenen Server und gehören dem Nutzer: Sie lassen sich vollständig exportieren und löschen. Eine Instanz kann mehrere Nutzer haben, etwa für Familie oder Freunde.

Die App ist kein Medizinprodukt. Sie erfasst und zeigt an, stellt aber keine Diagnosen und gibt keine Therapieempfehlungen.

Vision, Anforderungen, Architektur und Fahrplan stehen in [`docs/plan.md`](docs/plan.md).

## Stand

Etappe 1 (Gerüst) ist abgeschlossen: Server, Konten mit Rollen, Kennzahlen-Tabelle, Modul-Register und die installierbare Web-App mit Anmeldung stehen. Module gibt es noch keine; ihr Aufbau steht in [`modules/README.md`](modules/README.md). Als Nächstes folgt Etappe 2 (Kern). Was jede Etappe abschließt, steht in [`docs/etappen.md`](docs/etappen.md).

## Selbst hosten

Voraussetzung: Docker mit Compose.

```sh
git clone https://github.com/ZEN-ZER0-NULL/zerotohero-health.git
cd zerotohero-health
cp .env.example .env          # Einstellungen anpassen
mkdir -p data                 # muss der Kennung aus ZTH_UID/ZTH_GID gehören
docker compose up -d --build
```

Die App läuft dann auf `http://127.0.0.1:8090`, nur lokal erreichbar. Von anderen Geräten aus empfiehlt sich Tailscale (HTTPS über die Tailscale-Zertifikate), sonst ein Reverse Proxy mit HTTPS.

**Erstes Konto:** Die freie Registrierung ist beim ersten Start standardmäßig aus (`ZTH_OPEN_SIGNUP=false`). Lege zuerst ein Betreiber-Konto an und darin dein App-Konto:

```sh
docker compose exec zth pocketbase superuser upsert du@example.org EIN-LANGES-PASSWORT --dir=/pb/pb_data
```

Danach unter `http://127.0.0.1:8090/_/` anmelden, in der Sammlung `users` ein Konto anlegen und `role` auf `admin` setzen. Alles Weitere geht in der App unter **Konto**: freie Registrierung an- und abschalten, Einladungslinks erstellen (7 Tage gültig, einmal nutzbar, widerrufbar) und Rollen vergeben. `ZTH_OPEN_SIGNUP` wirkt nur beim allerersten Start; danach zählt der Schalter in der App.

**Daten:** Jede Person lädt unter **Konto > Deine Daten** alle eigenen Einträge als JSON herunter und kann ihr Konto samt aller Daten löschen. Auf dem Server liegt alles in `./data`.

## Datensicherung

Die Instanz sichert sich jede Nacht selbst (PocketBase-Backups). Admins sehen in der App unter **Konto > Datensicherung** das letzte Backup.

- **Zeitplan:** `0 3 * * *`. PocketBase führt ihn in **UTC** aus (geprüft im Quellcode von PocketBase 0.40.6, `tools/cron`: Standard-Zeitzone UTC). Das ist in Deutschland 04:00 Uhr, zur Sommerzeit 05:00 Uhr. Die letzten 7 Backups bleiben.
- **Ablage:** `./data/backups/`. Diese Backups liegen auf demselben Server. **Mindestens eine Kopie muss woanders liegen**, etwa per S3 oder indem du `./data/backups/` regelmäßig auf ein anderes Gerät kopierst.
- **S3 (optional):** In `.env` `ZTH_BACKUP_S3_BUCKET` setzen, dazu `ZTH_BACKUP_S3_REGION`, `ZTH_BACKUP_S3_ENDPOINT`, `ZTH_BACKUP_S3_ACCESS_KEY`, `ZTH_BACKUP_S3_SECRET` und bei Bedarf `ZTH_BACKUP_S3_FORCE_PATH_STYLE=true`. Der Server übernimmt die Werte bei jedem Start. Ohne Bucket bleibt die Einstellung, wie sie unter `/_/` steht.
- **Zeitplan ändern:** unter `/_/` in Settings > Backups. Ein geänderter Zeitplan bleibt bei Updates erhalten.

**Wiederherstellen:**

1. Unter `/_/` in Settings > Backups das gewünschte Backup herunterladen, oder es aus `./data/backups/` nehmen.
2. Container stoppen: `docker compose down`
3. Alten Stand beiseitelegen: `mv data data.alt`
4. Backup entpacken: `mkdir data && unzip data.alt/backups/NAME.zip -d data`
5. Die Backups mitnehmen: `cp -r data.alt/backups data/`
6. Rechte setzen (Kennung aus `.env`, Standard 1000): `sudo chown -R 1000:1000 data`
7. Starten: `mkdir -p data && docker compose up -d`, dann in der App prüfen. `data.alt` erst danach löschen.

Alternativ stellt `/_/` ein Backup direkt wieder her (Settings > Backups > Wiederherstellen); PocketBase startet dabei neu.

## Entwicklung

- Regeln fürs Bauen: [`CLAUDE.md`](CLAUDE.md)
- Architekturentscheidungen: [`docs/entscheidungen.md`](docs/entscheidungen.md)
- Abnahmekriterien pro Etappe: [`docs/etappen.md`](docs/etappen.md)

Backend-Tests: `PB_BIN=/pfad/zu/pocketbase npm test` (PocketBase 0.40.6). Web-App: siehe `web/` und die Befehle in [`CLAUDE.md`](CLAUDE.md). Neue Module kommen per Pull Request.

## Lizenz

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only).
