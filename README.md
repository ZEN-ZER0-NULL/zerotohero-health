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

**Daten:** Jede Person lädt unter **Konto > Deine Daten** alle eigenen Einträge als JSON herunter und kann ihr Konto samt aller Daten löschen. Auf dem Server liegt alles in `./data`. Mindestens eine Kopie davon gehört außerhalb des Servers.

## Entwicklung

- Regeln fürs Bauen: [`CLAUDE.md`](CLAUDE.md)
- Architekturentscheidungen: [`docs/entscheidungen.md`](docs/entscheidungen.md)
- Abnahmekriterien pro Etappe: [`docs/etappen.md`](docs/etappen.md)

Backend-Tests: `PB_BIN=/pfad/zu/pocketbase npm test` (PocketBase 0.40.6). Web-App: siehe `web/` und die Befehle in [`CLAUDE.md`](CLAUDE.md). Neue Module kommen per Pull Request.

## Lizenz

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only).
