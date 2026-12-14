# Datenquellen

Jede externe Datenquelle wird vor der Übernahme auf ihre Lizenz geprüft und hier eingetragen (Regel 15). Ausgangsbasis ist `docs/datenquellen.md` aus NutriFree.

Stand: Dezember 2026

| Quelle | Modul | Inhalt | Lizenz | Im Repo enthalten? |
| --- | --- | --- | --- | --- |
| Open Food Facts | Ernährung | verpackte Produkte, Barcodes, Nutri-Score | Datenbank: ODbL 1.0, Einzelinhalte: DbCL 1.0, Bilder: CC BY-SA | Nein. Abfrage über den eigenen Server, Ergebnisse werden im Katalog der Instanz gespeichert |
| USDA FoodData Central | Ernährung | Grundlebensmittel (englisch) | U.S. Public Domain ([Katalogeintrag](https://catalog.data.gov/dataset/fooddata-central)) | Nein. Import-Skript, die Daten lädt der Betreiber selbst |
| Bundeslebensmittelschlüssel (BLS) 4.0 | Ernährung | über 7.100 Lebensmittel und Gerichte (deutsch) | kostenfrei, ausdrücklich auch für App- und Softwareentwicklung; keine benannte Lizenz (z. B. CC BY), Quellenangabe verlangt | Nein. Import-Skript, die Datei lädt der Betreiber selbst |

## Open Food Facts

- Nur der Server fragt Open Food Facts, nie das Gerät (Regel 6). Route: `GET /api/ernaehrung/barcode/{code}`, nur für angemeldete Personen mit eingeschaltetem Modul Ernährung.
- Reihenfolge: eigenes Lebensmittel mit diesem Barcode, dann der Katalog, erst dann Open Food Facts. Ein Treffer landet im Katalog, die nächste Anfrage geht nicht mehr nach außen.
- Daten aus Open Food Facts bleiben unter der ODbL. Wer eine Datenbank der Instanz mit diesen Daten veröffentlicht, muss Open Food Facts nennen und die Datenbank unter derselben Lizenz weitergeben.
- Open Food Facts bittet um einen eindeutigen User-Agent. Die App sendet `ZTH_OFF_USER_AGENT` (Standardwert mit Projektname und Repo-Adresse). `ZTH_OFF_DISABLED=true` schaltet die Abfrage ab.
- Die Daten pflegen Freiwillige. Fehler sind möglich. Deshalb kann jede Person eine eigene Fassung eines Katalog-Eintrags anlegen; sie ersetzt das Original nur für sie.
- Der Nutri-Score wird unverändert übernommen. Für eigene Lebensmittel berechnet die App keinen.

## USDA FoodData Central

- Gemeinfrei. Empfohlene Quellenangabe: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.
- Import: `modules/ernaehrung/scripts/import-usda.mjs` (Aufruf im Kopf der Datei). Der Import ist wiederholbar, gleiche `fdcId` wird aktualisiert.
- Verwendete Nährstoffnummern: 208 (Energie kcal; ersatzweise 958/957 Atwater), 203 Eiweiß, 204 Fett, 205 Kohlenhydrate, 269 Zucker, 291 Ballaststoffe, 307 Natrium. Salz = Natrium × 2,5 (Umrechnung nach LMIV Anhang I Nr. 11).

## Bundeslebensmittelschlüssel (BLS)

Geprüft am 14.12.2026 an der Primärquelle [blsdb.de](https://blsdb.de) des Max Rubner-Instituts (MRI).

- Kostenfrei seit Version 4.0. FAQ 17 ([blsdb.de/faq](https://blsdb.de/faq)): „Der BLS 4.0 wird kostenfrei und ohne Lizenzbarrieren bereitgestellt.“ Die Daten können frei genutzt werden, genannt sind unter anderem „App- und Softwareentwicklung“.
- Quellenangabe nach FAQ 16: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 – Deutsche Nährstoffdatenbank. Karlsruhe. DOI [10.25826/Data20251217-134202-0](https://doi.org/10.25826/Data20251217-134202-0). Die App zeigt diese Angabe bei jedem BLS-Eintrag (Quelle) und in der Doku.
- Datei: `BLS_4_0_Daten_2025_DE.xlsx` (Excel, 7.140 Lebensmittel, 138 Nährstoffe, 418 Spalten). Die Dokumentation des MRI (`BLS_4_0_Dokumentation_DE.pdf`, Abschnitt 9.3) wiederholt die Nutzungsbedingungen der FAQ; dort steht zusätzlich: „Gemäß guter wissenschaftlicher Praxis sollte bei Veröffentlichungen die Quelle angegeben werden.“
- Nicht geklärt: Eine benannte Lizenz (etwa CC BY 4.0) mit Regeln zur Weitergabe und Bearbeitung nennen die Seiten nicht. Der Datensatz-Eintrag hinter der DOI (OpenAgrar) ließ sich nicht abrufen. Ob die Daten in einem öffentlichen AGPL-Repo mitgeliefert werden dürfen, ist damit nicht belegt.

Folge für das Projekt:

- Die BLS-Daten kommen **nicht ins Repo**. Weitergabe ist nicht ausdrücklich erlaubt.
- **Import-Skript** wie bei USDA: Der Betreiber lädt die Datei selbst beim MRI und importiert sie in den Katalog seiner Instanz. Das deckt die Nutzung „App- und Softwareentwicklung“ ab.

  ```
  ZTH_URL=http://localhost:8090 ZTH_SUPERUSER_EMAIL=… ZTH_SUPERUSER_PASSWORD=… \
  node modules/ernaehrung/scripts/import-bls.mjs BLS_4_0_Daten_2025_DE.xlsx
  ```

  Wiederholbar: gleicher BLS-Code wird aktualisiert. Kein Fremdpaket, die Datei liest `scripts/xlsx.mjs`. Geprüft mit der Datei vom 11.12.2025: 7.140 Lebensmittel übernommen, keiner übersprungen.
- **Übernommene Spalten** (Werte je 100 g essbarer Anteil, BLS-Dokumentation 2.2): `ENERCC` Energie (kcal), `PROT625` Protein, `FAT` Fett, `CHO` Kohlenhydrate verfügbar, `SUGAR` Zucker, `FIBT` Ballaststoffe, `NACL` Salz. Name: Spalte „Lebensmittelbezeichnung“ (deutsch), Bezug: „BLS Code“. Die Spalten werden über ihren Code in der Kopfzeile gefunden, nicht über die Position.
- **Werte ohne Zahl:** `<LOD` bzw. `<LOQ` (unter der Nachweis- oder Bestimmungsgrenze) und `-` (kein Wert) werden als 0 übernommen. [Festlegung] Betroffen sind in Version 4.0 wenige Felder (Ballaststoffe 53, Fett 28, Protein 23 von je 7.140).
- **Quellenangabe in der App:** Die Details jedes BLS-Eintrags zeigen die Quellenangabe des MRI mit DOI.
- Wer eine Instanz betreibt, gibt die Daten nur innerhalb der eigenen Instanz an deren Nutzer weiter. Eine Veröffentlichung der Datenbank als Ganzes ist nicht vorgesehen.
- Nennt das MRI später eine offene Lizenz mit Weitergabe (z. B. CC BY 4.0), wird diese Seite angepasst.
