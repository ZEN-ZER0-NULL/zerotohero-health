# Datenquellen

Jede externe Datenquelle wird vor der Übernahme auf ihre Lizenz geprüft und hier eingetragen (Regel 15). Ausgangsbasis ist `docs/datenquellen.md` aus NutriFree.

Stand: Dezember 2026

| Quelle | Modul | Inhalt | Lizenz | Im Repo enthalten? |
| --- | --- | --- | --- | --- |
| Open Food Facts | Ernährung | verpackte Produkte, Barcodes, Nutri-Score | Datenbank: ODbL 1.0, Einzelinhalte: DbCL 1.0, Bilder: CC BY-SA | Nein. Abfrage über den eigenen Server, Ergebnisse werden im Katalog der Instanz gespeichert |
| USDA FoodData Central | Ernährung | Grundlebensmittel (englisch) | U.S. Public Domain ([Katalogeintrag](https://catalog.data.gov/dataset/fooddata-central)) | Nein. Import-Skript, die Daten lädt der Betreiber selbst |
| Bundeslebensmittelschlüssel (BLS) 4.0 | Ernährung | über 7.100 Lebensmittel und Gerichte (deutsch) | kostenfrei seit Version 4.0, **genaue Lizenz noch nicht geprüft** | Nein, noch nicht angebunden |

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

- Das Max Rubner-Institut stellt den BLS seit Version 4.0 kostenfrei bereit (vorher kostenpflichtig).
- Offen: die genaue Lizenz (Weitergabe, Bearbeitung, verlangte Quellenangabe) und das Dateiformat. Quelle: [blsdb.de](https://www.blsdb.de) und die Seite des [Max Rubner-Instituts](https://www.mri.bund.de/en/institutes/nutritional-behaviour/translate-to-english-arbeitsbereiche/german-nutrient-database-bundeslebensmittelschluessel-bl/).
- Bis das geklärt ist, gibt es keinen Import. Danach höchstens ein Skript, das der Betreiber mit einer selbst geladenen Datei ausführt. Die Daten kommen nicht ins Repo.
