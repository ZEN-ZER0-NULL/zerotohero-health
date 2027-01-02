<p align="center">
  <img src="docs/banner.svg" alt="Zero to Hero Health: Ernährung und Bewegung tracken, auf deinem eigenen Server" width="100%">
</p>

<p align="center">
  <a href="#selbst-hosten"><img src="https://img.shields.io/badge/Selbst-hosten-a070d0?style=for-the-badge&labelColor=0e0e0e" alt="Selbst hosten"></a>
</p>

<p align="center">
  <a href="#die-module"><b>Module</b></a> ·
  <a href="#so-sieht-es-aus"><b>Screenshots</b></a> ·
  <a href="#selbst-hosten"><b>Selbst hosten</b></a> ·
  <a href="#datensicherung"><b>Datensicherung</b></a> ·
  <a href="#mitmachen"><b>Mitmachen</b></a> ·
  <a href="#lizenz"><b>Lizenz</b></a>
</p>

<p align="center">
  <a href="https://github.com/ZEN-ZER0-NULL/zerotohero-health/actions/workflows/ci.yml?query=branch%3Amain"><img src="https://github.com/ZEN-ZER0-NULL/zerotohero-health/actions/workflows/ci.yml/badge.svg?branch=main&event=push" alt="Tests"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-1.0.0-6fdcb0?labelColor=0e0e0e" alt="Version 1.0.0"></a>
  <img src="https://img.shields.io/badge/Etappe_5_von_6-fertig-6fdcb0?labelColor=0e0e0e" alt="Etappe 5 von 6 fertig">
  <img src="https://img.shields.io/badge/kostenlos-ohne_Abo_und_Tracking-a070d0?labelColor=0e0e0e" alt="Kostenlos, ohne Abo und Tracking">
  <img src="https://img.shields.io/badge/Lizenz-AGPL--3.0-6a5d82?labelColor=0e0e0e" alt="Lizenz: AGPL-3.0">
</p>

<p align="center">
  <em>Eine Gesundheits-App, die dir gehört:<br>ohne Abo, ohne Werbung, mit Formeln, die ihre Quellen nennen.</em>
</p>

---

**Zero to Hero Health** ist eine quelloffene Plattform zum Selbsthosten. Sie hilft dir, Gewicht, Ernährung und Training zu tracken. Die Daten liegen auf deinem eigenen Server, lassen sich vollständig herunterladen und löschen. Eine Instanz kann mehrere Personen haben, etwa Familie oder Freunde. Die App besteht aus Modulen, und jede Person schaltet nur ein, was sie braucht.

> [!IMPORTANT]
> **Kein Medizinprodukt.** Die App erfasst und zeigt an. Sie stellt keine Diagnosen und gibt keine Therapie- oder Dosishinweise.

## Die Module

| Modul | Was es kann | Stand |
| --- | --- | :---: |
| **Kern** | Konten mit Rollen und Einladungen, Einrichtung mit Profil und Modulwahl, Gewichtsverlauf, Dashboard „Heute“, Export und Löschen aller Daten, nächtliche Backups | ✅ |
| **Ernährung** | Kalorien tracken mit Suche, Barcode und eigenen Lebensmitteln (Open Food Facts, USDA, BLS), Tagesbudget nach Ziel und Tempo, Makros, Plan-Check gegen den echten Gewichtsverlauf, Wasser, Fasten (optional) | ✅ |
| **Bewegung** | Übungskatalog mit MET-Werten aus dem Compendium 2024, eigene Übungen, Training frei tracken mit Vorlagen, Live-Stoppuhr mit Ringen und Anfeuern alle 5 Minuten, Wochenziel. Der geschätzte Verbrauch erhöht das Budget in Ernährung anteilig | ✅ |
| **Motivation und Alltag** | Streaks mit Joker, Kalender, Wochenbericht, Urlaubsmodus, Erinnerungen per Push | ✅ |

✅ nutzbar · 🔜 geplant

Weitere Module, etwa für Schlaf, können folgen, auch von anderen. Module tauschen nur Kennzahlen über den Kern aus und lesen keine fremden Tabellen. Wie ein Modul aufgebaut ist, steht in [`modules/README.md`](modules/README.md).

## So sieht es aus

<p align="center">
  <img src="docs/screenshots/heute.png" alt="Heute: Training, Kalorienbudget und Wasser" width="19%">
  <img src="docs/screenshots/streaks.png" alt="Streaks und Wochenbericht" width="19%">
  <img src="docs/screenshots/ernaehrung.png" alt="Ernährung: Budget, Makros und Wochenschnitt" width="19%">
  <img src="docs/screenshots/bewegung.png" alt="Bewegung: Training des Tages und Wochenziel" width="19%">
  <img src="docs/screenshots/kalender.png" alt="Kalender mit Tagesdetails" width="19%">
</p>

<sub>Beispieldaten. Die Bilder erzeugt `npm run screenshots` im Ordner `web`.</sub>

## So funktioniert die App

| | |
| --- | --- |
| **Offline zuerst** | Einträge landen sofort auf dem Gerät und werden abgeglichen, sobald der Server erreichbar ist. Bei zwei Geräten gewinnt die letzte Änderung. |
| **Installierbar** | Eine Web-App für Handy und Browser, ohne App-Store. |
| **Dein Tag in Ortszeit** | Budget, Wochenziel und Kennzahlen hängen am lokalen Kalendertag, nicht an UTC. |
| **Keine fremden Server** | Keine CDNs, keine fremden Schriften, kein Tracking. Nur der eigene Server fragt Open Food Facts nach einem Barcode. |
| **Kein Druck** | Keine Bestenlisten, kein Teilen. Das Wochenziel setzt du selbst, die App bewertet nichts. |
| **Formeln mit Quelle** | Jede Rechnung steht mit Beleg in [`docs/berechnungen.md`](docs/berechnungen.md). Wo eine Studie fehlt, steht dort „Annahme“ oder „Festlegung“. |
| **Deine Daten** | Download als JSON und Löschen des Kontos samt allen Einträgen in der App (DSGVO Art. 17 und 20). |

## Fahrplan

| Etappe | Inhalt | Stand |
| :---: | --- | :---: |
| 1 | Gerüst: Server, Docker, CI, Modul-Register, Kennzahlen, Anmeldung | ✅ |
| 2 | Kern: Konten und Einladungen, Einrichtung, Profil, Gewicht, Dashboard, Export und Löschen, Backups | ✅ |
| 3 | Ernährung: Umzug aus NutriFree, dazu der Bundeslebensmittelschlüssel | ✅ |
| 4 | Bewegung: Übungskatalog, freies Erfassen, Abläufe mit Timer, Verbrauch fürs Budget | ✅ |
| 5 | Motivation und Alltag. Ergebnis: **Version 1.0** ([Änderungen](CHANGELOG.md)) | ✅ |
| 6 | Ergänzungen | 🔜 |

Was jede Etappe abschließt, steht in [`docs/etappen.md`](docs/etappen.md), Vision und Anforderungen in [`docs/plan.md`](docs/plan.md).

## Warum so?

Die wichtigsten Rechnungen und ihre Belege. Alle Formeln, Grenzen und Ungenauigkeiten stehen in [`docs/berechnungen.md`](docs/berechnungen.md).

| Rechnung | Befund | Quelle |
| --- | --- | --- |
| Grundumsatz nach Mifflin-St Jeor | im systematischen Review die genaueste der verglichenen Formeln | Frankenfield et al. (2005), [PubMed 15883556](https://pubmed.ncbi.nlm.nih.gov/15883556/) |
| Eiweiß 1,6 g je kg beim Ab- und Zunehmen | ab diesem Wert kein weiterer Muskelzuwachs bei Krafttraining (49 RCTs). Der Übertrag aufs Abnehmen ist eine Festlegung | Morton et al. (2018), [PubMed 28698222](https://pubmed.ncbi.nlm.nih.gov/28698222/) |
| Wasser 1,6 l (Frauen) bzw. 2,0 l (Männer) aus Getränken | 80 % der angemessenen Gesamtzufuhr nach EFSA | EFSA (2010), [doi:10.2903/j.efsa.2010.1459](https://doi.org/10.2903/j.efsa.2010.1459) |
| Verbrauch beim Training = (MET − 1) × kg × Stunden | MET-Werte unverändert aus dem Compendium. Das Compendium sagt selbst, dass es keine genauen Werte für Einzelpersonen liefert. Deshalb geht nur ein Anteil (Standard 50 %) ins Budget | Herrmann et al. (2024), [doi:10.1016/j.jshs.2023.10.010](https://doi.org/10.1016/j.jshs.2023.10.010) |
| Kein höheres Wasserziel nach dem Training | Schweißraten schwanken stark. Die App zeigt nur einen Hinweis | Sawka et al. (2007), [PubMed 17277604](https://pubmed.ncbi.nlm.nih.gov/17277604/) |

Datenquellen und ihre Lizenzen (Open Food Facts, USDA, BLS, Compendium) stehen in [`docs/datenquellen.md`](docs/datenquellen.md).

## Was du brauchst

- Einen Rechner oder Server, der dauerhaft läuft: Homeserver oder gemieteter Server.
- Docker mit Compose.
- Für den Zugriff von anderen Geräten: Tailscale oder einen Reverse Proxy mit HTTPS.

Einen Ein-Klick-Installer gibt es bewusst nicht. Irgendjemand muss die Daten hosten. Wer eine Instanz betreibt, kann sie für andere öffnen.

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

**Lebensmittel:** Der Katalog bringt gut 7.100 deutsche Grundlebensmittel aus dem Bundeslebensmittelschlüssel (BLS 4.0, Max Rubner-Institut) mit; der Server übernimmt sie beim ersten Start von selbst. Markenprodukte findet die App über den Barcode oder mit dem Knopf „Bei Open Food Facts suchen“. Weitere Quellen (neuerer BLS, USDA): [`katalog/README.md`](katalog/README.md).

**Daten:** Jede Person lädt unter **Konto > Deine Daten** alle eigenen Einträge als JSON herunter und kann ihr Konto samt aller Daten löschen. Auf dem Server liegt alles in `./data`.

## Datenschutz

Die App zeigt unter **Konto > Datenschutz und Hinweise**, wo die Daten liegen und wer sie sieht. Admins tragen unter **Konto > Betreiber** Name und Kontakt ein. Wer die Instanz für andere öffnet, findet in [`docs/betrieb.md`](docs/betrieb.md) eine Vorlage zu Gesundheitsdaten nach DSGVO Art. 9 (keine Rechtsberatung).

## Erinnerungen

Jede Person schaltet unter **Konto > Erinnerungen** ein, woran die App sie erinnern soll, und erlaubt Mitteilungen auf ihrem Gerät. Eine Erinnerung kommt nur, wenn an dem Tag noch nichts eingetragen ist, höchstens einmal am Tag und nicht im Urlaub.

- Der Server signiert die Push-Nachrichten selbst und schickt sie ohne Inhalt an den Push-Dienst des Browsers. Den Text holt das Gerät danach vom eigenen Server.
- Push braucht HTTPS (Tailscale oder Reverse Proxy). Auf dem iPhone kommen Erinnerungen ab iOS 16.4 an, und nur, wenn die App auf dem Home-Bildschirm liegt.
- Optional in `.env`: `ZTH_PUSH_CONTACT` (Kontakt für die Push-Dienste, `mailto:` oder `https:`).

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

## Mitmachen

Fehler gefunden, eine Formel ohne Beleg oder Lust auf ein eigenes Modul? Beiträge sind willkommen, jeweils per Pull Request. Die Regeln fürs Bauen stehen in [`CLAUDE.md`](CLAUDE.md), der Aufbau eines Moduls in [`modules/README.md`](modules/README.md).

Am meisten hilft gerade:

- [ ] **Testen im Alltag.** Ernährung und Bewegung täglich nutzen und melden, wo etwas hakt.
- [ ] **Selbst hosten.** Auf anderer Hardware und hinter anderen Reverse Proxys aufsetzen und berichten.
- [ ] **Belege prüfen.** Quellen in [`docs/berechnungen.md`](docs/berechnungen.md) gegenlesen, besonders die als Annahme oder Festlegung markierten Stellen.
- [ ] **Ideen für Module nach Version 1.0.** Geplant sind unter anderem Rezepte, Einkaufsliste und Mikronährstoffe.

## Entstehung

> [!NOTE]
> Diese App entsteht mit Unterstützung von **Claude**, einer KI von Anthropic. Die KI ist für dieses Projekt verändert und auf wissenschaftliches Arbeiten ausgelegt.

- **Belege zuerst:** Formeln stützen sich bevorzugt auf systematische Reviews und Meta-Analysen, begutachtete Studien und Stellungnahmen von Fachgremien wie der EFSA. Foren, Blogs und soziale Medien gelten nicht als Beleg.
- **Kennzeichnung:** In [`docs/berechnungen.md`](docs/berechnungen.md) ist jede Aussage als belegt, als Fachstand oder als Festlegung des Projekts markiert.
- **Entscheidungen nachvollziehbar:** Jede Abweichung vom Plan steht mit Begründung und Datum in [`docs/entscheidungen.md`](docs/entscheidungen.md).

Idee, Ziele und Entscheidungen kommen von **ZEN-ZER0-NULL** ([@ZEN-ZER0-NULL](https://github.com/ZEN-ZER0-NULL)), der das Projekt betreut. Code, Tests und Texte schreibt die KI, ein Mensch prüft sie und gibt sie frei. In der Git-Historie steht Claude als Co-Autor. Auch so können Fehler drinstecken. Wenn dir etwas falsch vorkommt, [öffne ein Issue](https://github.com/ZEN-ZER0-NULL/zerotohero-health/issues). Hinweise mit Quelle helfen am meisten.

Vorgänger sind NutriFree (Ernährung) und STRIKES (Timer-Idee).

## Für Entwickler

<details>
<summary><strong>Lokal starten</strong></summary>

Voraussetzung: Node.js 22 und PocketBase 0.40.6.

```bash
# Server
mkdir -p data && docker compose up -d --build

# Web-App mit Hot Reload (API über Proxy auf :8090)
cd web
npm install
npm run dev
```

Tests: `PB_BIN=/pfad/zu/pocketbase npm test` (Backend gegen eine echte PocketBase), in `web/`: `npm run check` (Typen), `npm test` (Vitest), `PB_BIN=/pfad/zu/pocketbase npm run test:e2e` (Playwright).
</details>

<details>
<summary><strong>Technik</strong></summary>

PocketBase als Server in einem Docker-Container, dazu eine Web-App mit Svelte 5, TypeScript und Vite, installierbar und offline-fähig. Keine externen Dienste zur Laufzeit.

| Pfad | Inhalt |
| --- | --- |
| `backend/` | Migrationen und Hooks des Kerns, Modul-Register für den Server |
| `modules/<id>/` | ein Ordner pro Modul: Beschreibung `modul.ts`, Oberfläche, Texte, Server-Teil, Tests |
| `web/src/lib/sync.svelte.ts` | Warteschlange und Abgleich für den Offline-Betrieb |
| `web/src/lib/metrics.svelte.ts` | Kennzahlen lesen, der einzige Weg zwischen Modulen |
| `tests/` | Backend-Tests gegen eine echte PocketBase |
| `docs/` | Plan, Etappen, Entscheidungen, Berechnungen, Datenquellen |
</details>

<details>
<summary><strong>Eigenes Modul</strong></summary>

Ordner unter `modules/` anlegen, Beschreibung in `modul.ts` schreiben, `npm run modules` in `web/` ausführen und per Pull Request einreichen. Tabellen tragen das Präfix des Moduls, jede Tabelle mit Nutzerdaten braucht einen Test mit zwei Personen. Details in [`modules/README.md`](modules/README.md).
</details>

## Lizenz

| Was | Lizenz |
| --- | --- |
| Code | [GNU AGPL v3.0](LICENSE) (AGPL-3.0-only) |
| Daten aus Open Food Facts | ODbL 1.0, siehe [`docs/datenquellen.md`](docs/datenquellen.md) |
| MET-Werte | Compendium of Physical Activities 2024, frei nutzbar mit Quellenangabe, Werte unverändert |
| Schrift | Systemschriften, keine eingebundenen Schriftdateien |

---

<p align="center">
  <sub>Ein Projekt von <a href="https://github.com/ZEN-ZER0-NULL"><b>ZEN-ZER0-NULL</b></a> · Wissen sollte kein Privileg sein.</sub>
</p>
