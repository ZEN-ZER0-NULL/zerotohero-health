# Datenquellen

Jede externe Datenquelle wird vor der Übernahme auf ihre Lizenz geprüft und hier eingetragen (Regel 15). Ausgangsbasis ist `docs/datenquellen.md` aus NutriFree.

Stand: Dezember 2026

| Quelle | Modul | Inhalt | Lizenz | Im Repo enthalten? |
| --- | --- | --- | --- | --- |
| Open Food Facts | Ernährung | verpackte Produkte, Barcodes, Nutri-Score | Datenbank: ODbL 1.0, Einzelinhalte: DbCL 1.0, Bilder: CC BY-SA | Nein. Abfrage über den eigenen Server, Ergebnisse werden im Katalog der Instanz gespeichert |
| USDA FoodData Central | Ernährung | Grundlebensmittel (englisch) | U.S. Public Domain ([Katalogeintrag](https://catalog.data.gov/dataset/fooddata-central)) | Nein. Der Betreiber legt die Datei in `katalog/`, der Server übernimmt sie beim Start (oder Import-Skript) |
| Bundeslebensmittelschlüssel (BLS) 4.0 | Ernährung | über 7.100 Lebensmittel und Gerichte (deutsch) | kostenfrei, ausdrücklich auch für App- und Softwareentwicklung; keine benannte Lizenz (z. B. CC BY), Quellenangabe verlangt | Ja, umgewandelt in `modules/ernaehrung/data/bls-4.0.katalog.json` (Entscheidung 50). Der Server übernimmt sie beim Start |

## Open Food Facts

- Nur der Server fragt Open Food Facts, nie das Gerät (Regel 6). Route: `GET /api/ernaehrung/barcode/{code}`, nur für angemeldete Personen mit eingeschaltetem Modul Ernährung.
- Textsuche: `GET /api/ernaehrung/off-search?q=…` fragt `/cgi/search.pl` von Open Food Facts, nur wenn die Person in der Suche auf „Bei Open Food Facts suchen“ tippt. Open Food Facts erlaubt 10 Suchanfragen pro Minute und IP und untersagt Suche beim Tippen ([API-Doku](https://openfoodfacts.github.io/openfoodfacts-server/api/), geprüft am 19.12.2026). Der Server lässt deshalb höchstens 8 Suchen pro Minute für die ganze Instanz durch (danach HTTP 429). Treffer mit Nährwerten landen im Katalog; vorhandene Katalog-Einträge mit demselben Barcode bleiben unverändert.
- Reihenfolge: eigenes Lebensmittel mit diesem Barcode, dann der Katalog, erst dann Open Food Facts. Ein Treffer landet im Katalog, die nächste Anfrage geht nicht mehr nach außen.
- Daten aus Open Food Facts bleiben unter der ODbL. Wer eine Datenbank der Instanz mit diesen Daten veröffentlicht, muss Open Food Facts nennen und die Datenbank unter derselben Lizenz weitergeben.
- Open Food Facts bittet um einen eindeutigen User-Agent. Die App sendet `ZTH_OFF_USER_AGENT` (Standardwert mit Projektname und Repo-Adresse). `ZTH_OFF_DISABLED=true` schaltet die Abfrage ab.
- Die Daten pflegen Freiwillige. Fehler sind möglich. Deshalb kann jede Person eine eigene Fassung eines Katalog-Eintrags anlegen; sie ersetzt das Original nur für sie.
- Der Nutri-Score wird unverändert übernommen. Für eigene Lebensmittel berechnet die App keinen.

## USDA FoodData Central

- Gemeinfrei. Empfohlene Quellenangabe: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.
- Übernahme: JSON-Datei in den Ordner `katalog/` legen, beim Bauen des Images wird sie zur Katalog-Datei (`modules/ernaehrung/scripts/katalog-datei.mjs`), der Server übernimmt sie beim Start. Alternativ von Hand: `modules/ernaehrung/scripts/import-usda.mjs` (Aufruf im Kopf der Datei). Der Import ist wiederholbar, gleiche `fdcId` wird aktualisiert.
- Verwendete Nährstoffnummern: 208 (Energie kcal; ersatzweise 958/957 Atwater), 203 Eiweiß, 204 Fett, 205 Kohlenhydrate, 269 Zucker, 291 Ballaststoffe, 307 Natrium. Salz = Natrium × 2,5 (Umrechnung nach LMIV Anhang I Nr. 11).

## Bundeslebensmittelschlüssel (BLS)

Geprüft am 14.12.2026 an der Primärquelle [blsdb.de](https://blsdb.de) des Max Rubner-Instituts (MRI).

- Kostenfrei seit Version 4.0. FAQ 17 ([blsdb.de/faq](https://blsdb.de/faq)): „Der BLS 4.0 wird kostenfrei und ohne Lizenzbarrieren bereitgestellt.“ Die Daten können frei genutzt werden, genannt sind unter anderem „App- und Softwareentwicklung“.
- Quellenangabe nach FAQ 16: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 – Deutsche Nährstoffdatenbank. Karlsruhe. DOI [10.25826/Data20251217-134202-0](https://doi.org/10.25826/Data20251217-134202-0). Die App zeigt diese Angabe bei jedem BLS-Eintrag (Quelle) und in der Doku.
- Datei: `BLS_4_0_Daten_2025_DE.xlsx` (Excel, 7.140 Lebensmittel, 138 Nährstoffe, 418 Spalten). Die Dokumentation des MRI (`BLS_4_0_Dokumentation_DE.pdf`, Abschnitt 9.3) wiederholt die Nutzungsbedingungen der FAQ; dort steht zusätzlich: „Gemäß guter wissenschaftlicher Praxis sollte bei Veröffentlichungen die Quelle angegeben werden.“
- Nicht geklärt: Eine benannte Lizenz (etwa CC BY 4.0) mit Regeln zur Weitergabe und Bearbeitung nennen die Seiten nicht. Der Datensatz-Eintrag hinter der DOI (OpenAgrar) ließ sich nicht abrufen. Ob die Daten in einem öffentlichen AGPL-Repo mitgeliefert werden dürfen, ist damit nicht belegt.

Folge für das Projekt:

- **Die BLS-Daten liegen im Repo** (Entscheidung 50, Entscheidung von Zen am 19.12.2026, ersetzt den Teil „nicht ins Repo“ von Entscheidung 31). Grundlage: FAQ 1 und 17 („kostenfrei und ohne Lizenzbarrieren“, Nutzung ausdrücklich für „App- und Softwareentwicklung“). **Restrisiko:** Weitergabe ist nicht ausdrücklich erlaubt, aber auch nicht untersagt. Untersagt das MRI die Weitergabe oder nennt es eine Lizenz mit anderen Bedingungen, wird die Datei aus dem Repo entfernt und diese Seite angepasst.
- **Datei:** `modules/ernaehrung/data/bls-4.0.katalog.json`, eine Zeile je Lebensmittel, 7.140 Einträge. Erzeugt mit `scripts/katalog-datei.mjs` aus `BLS_4_0_Daten_2025_DE.xlsx` (in `BLS_4_0_2025_DE.zip`, Stand 11.12.2025; SHA-256 der .xlsx `524bbefe25b691f5cb3de7a9f3e27fa2967aebfeabf217d99414ba7806e78c60`). Übernommen sind nur Name, BLS-Code und sieben Nährwerte, nicht die übrigen 131 Nährstoffe.
- **Übernahme:** Beim Bauen des Images wird die Datei zur Katalog-Datei, der Server übernimmt die Einträge beim Start, nur wenn sich die Datei geändert hat (Prüfsumme in `pb_data/ernaehrung_katalog.sha256`). Kein Schritt für den Betreiber.
- **Neuer BLS-Stand:** ZIP-Datei oder .xlsx in `katalog/` legen und neu bauen; Einträge mit gleichem BLS-Code werden aktualisiert. Für das Repo die Datei mit `scripts/katalog-datei.mjs` neu erzeugen und Datum und Prüfsumme hier anpassen.
- **Import-Skript** wie bei USDA: Der Betreiber lädt die Datei selbst beim MRI und importiert sie in den Katalog seiner Instanz. Das deckt die Nutzung „App- und Softwareentwicklung“ ab.

  ```
  ZTH_URL=http://localhost:8090 ZTH_SUPERUSER_EMAIL=… ZTH_SUPERUSER_PASSWORD=… \
  node modules/ernaehrung/scripts/import-bls.mjs BLS_4_0_Daten_2025_DE.xlsx
  ```

  Wiederholbar: gleicher BLS-Code wird aktualisiert. Kein Fremdpaket, die Datei liest `scripts/xlsx.mjs`. Geprüft mit der Datei vom 11.12.2025: 7.140 Lebensmittel übernommen, keiner übersprungen.
- **Übernommene Spalten** (Werte je 100 g essbarer Anteil, BLS-Dokumentation 2.2): `ENERCC` Energie (kcal), `PROT625` Protein, `FAT` Fett, `CHO` Kohlenhydrate verfügbar, `SUGAR` Zucker, `FIBT` Ballaststoffe, `NACL` Salz. Name: Spalte „Lebensmittelbezeichnung“ (deutsch), Bezug: „BLS Code“. Die Spalten werden über ihren Code in der Kopfzeile gefunden, nicht über die Position.
- **Werte ohne Zahl:** `<LOD` bzw. `<LOQ` (unter der Nachweis- oder Bestimmungsgrenze) und `-` (kein Wert) werden als 0 übernommen. [Festlegung] Betroffen sind in Version 4.0 wenige Felder (Ballaststoffe 53, Fett 28, Protein 23 von je 7.140).
- **Quellenangabe in der App:** Die Details jedes BLS-Eintrags zeigen die Quellenangabe des MRI mit DOI.
- **Quellenangabe im Repo:** `modules/ernaehrung/data/README.md` nennt Quelle, DOI und Nutzungsbedingungen.

## Compendium of Physical Activities (MET-Werte)

Geprüft am 14.12.2026 an der Primärquelle [pacompendium.com](https://pacompendium.com/) (Abschnitt „Using the Compendium“).

- Nutzung: „The Adult, Older Adult, and Wheelchair Compendia are free to use for commercial purposes.“ Eine Nutzung in Apps ist nicht eigens genannt, aber durch die freie Nutzung auch für kommerzielle Zwecke gedeckt. [Primärquelle, kein Peer-Review]
- Auflagen: „Please do not change MET values or combine activities with different MET levels.“ und „Please cite the Compendium website or publication(s).“ Die App übernimmt die Werte deshalb unverändert, mit Code der Aktivität, und nennt die Quelle.
- Quelle: Herrmann SD, Willis EA, Ainsworth BE et al. (2024): 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. J Sport Health Sci 13(1):6–12. DOI [10.1016/j.jshs.2023.10.010](https://doi.org/10.1016/j.jshs.2023.10.010)
- Der Artikel steht unter CC BY-NC-ND 4.0. Das betrifft den Text des Artikels. Die App übernimmt nur einzelne MET-Werte und Codes, keine Texte, und beschreibt die Aktivitäten in eigenen Worten.
- Nicht geklärt: Eine benannte Lizenz für die Wertetabelle selbst gibt es nicht. Für Fragen nennt die Seite eine Kontaktadresse.
- Nachweis: Startseite mit dem Abschnitt „Using the Compendium“ als PDF vom 14.12.2026: [`docs/nachweise/2026-12-14_compendium-nutzung.pdf`](nachweise/2026-12-14_compendium-nutzung.pdf). Die Zitate oben stimmen mit dem PDF überein. Ändern sich die Bedingungen, gilt bis zur erneuten Prüfung dieser Stand.

Folge: Der Startkatalog von Bewegung (Etappe 4) darf mit MET-Werten aus dem Compendium im Repo liegen, mit Code, unverändertem Wert und Quellenangabe.

- Umgesetzt in `modules/bewegung/katalog.ts`: 47 Aktivitäten, 34 Übungen. Alle Codes und Werte am 14.12.2026 gegen die Wertetabelle geprüft: [`docs/nachweise/2026-12-14_compendium-2024-wertetabelle.pdf`](nachweise/2026-12-14_compendium-2024-wertetabelle.pdf) (Adult Compendium 2024, 28 Seiten). Die Beschreibungen sind eigene Worte. Die App zeigt die Quellenangabe unter dem Katalog.

## wger (Übungen)

Geprüft am 14.12.2026 an der Primärquelle ([README des Projekts](https://github.com/wger-project/wger)).

- Code: AGPL-3.0-or-later. Übungsdaten: „Creative Commons (see individual entries)“. Die Lizenz hängt also am einzelnen Eintrag.
- wger liefert keine MET-Werte. Für den Verbrauch braucht jede Übung trotzdem einen Wert aus dem Compendium.

Folge: In Etappe 4 nicht nötig. Übernommen wird nur, wenn die Lizenz jedes Eintrags geprüft und in der App genannt ist.

## PAR-Q+ (Vorbild für Sicherheitsfragen)

Geprüft am 14.12.2026 am Fragebogen selbst (Fassung 2025).

- „Copyright © 2025 PAR-Q+ Collaboration“. „You are encouraged to photocopy the PAR-Q+. You must use the entire questionnaire and NO changes are permitted.“ [Primärquelle, kein Peer-Review]

Folge: Die App übernimmt den PAR-Q+ nicht, weder ganz noch in Teilen. Bewegung stellt wenige eigene Fragen zu denselben Themen und verweist für die vollständige Prüfung auf Ärztin oder Arzt.

