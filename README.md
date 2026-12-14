# Zero to Hero Health

Eine quelloffene, selbst gehostete Gesundheitsplattform aus Modulen. Die ersten Module sind Ernährung und Bewegung.

## Zweck

Die App hilft dabei, das eigene Gewicht, die Ernährung und die Bewegung zu tracken, ohne Abo, ohne Werbung und ohne Tracking. Die Daten liegen auf dem eigenen Server und gehören dem Nutzer: Sie lassen sich vollständig exportieren und löschen. Eine Instanz kann mehrere Nutzer haben, etwa für Familie oder Freunde.

Die App ist kein Medizinprodukt. Sie erfasst und zeigt an, stellt aber keine Diagnosen und gibt keine Therapieempfehlungen.

Vision, Anforderungen, Architektur und Fahrplan stehen in [`docs/plan.md`](docs/plan.md).

## Stand

Etappe 1 (Gerüst) läuft. Es gibt noch keine lauffähige App. Was jede Etappe abschließt, steht in [`docs/etappen.md`](docs/etappen.md).

## Selbst hosten

Folgt mit Etappe 1. Geplant ist Docker Compose mit einem Container, Daten in `./data`, empfohlen im privaten Netz über Tailscale.

## Entwicklung

- Regeln fürs Bauen: [`CLAUDE.md`](CLAUDE.md)
- Architekturentscheidungen: [`docs/entscheidungen.md`](docs/entscheidungen.md)
- Abnahmekriterien pro Etappe: [`docs/etappen.md`](docs/etappen.md)

Neue Module kommen per Pull Request. Befehle für Tests und Build werden in Etappe 1 angelegt.

## Lizenz

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only).
