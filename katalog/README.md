# Zusätzliche Lebensmittel für den Katalog

Der BLS 4.0 ist schon dabei (`modules/ernaehrung/data/`). Hier legst du nur Dateien ab, die zusätzlich
in den Katalog deiner Instanz sollen. Beim Bauen des Images (`docker compose up -d --build`) wird daraus
zusammen mit den mitgelieferten Daten eine Katalog-Datei; der Server übernimmt sie beim Start von selbst.
Gleiche Einträge werden aktualisiert, nicht verdoppelt.

| Datei | Quelle | Woher |
|---|---|---|
| `BLS_*.zip` oder `BLS_*_Daten_*.xlsx` | neuerer Stand des Bundeslebensmittelschlüssels | [blsdb.de](https://blsdb.de), Max Rubner-Institut |
| `*.json` | USDA FoodData Central (Foundation Foods, SR Legacy), englische Namen | [fdc.nal.usda.gov](https://fdc.nal.usda.gov/download-datasets) |

Dateien in diesem Ordner kommen nicht ins Repo (`.gitignore`). Lizenzen und Quellenangaben: [`docs/datenquellen.md`](../docs/datenquellen.md).
