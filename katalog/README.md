# Lebensmittel-Katalog

Leg hier die Dateien ab, aus denen deine Instanz den gemeinsamen Lebensmittel-Katalog füllt.
Beim Bauen des Images (`docker compose up -d --build`) wird daraus eine Katalog-Datei; der Server
übernimmt sie beim Start von selbst. Ein neuer Stand der Dateien wird beim nächsten Bauen übernommen,
gleiche Einträge werden aktualisiert, nicht verdoppelt.

| Datei | Quelle | Woher |
|---|---|---|
| `BLS_4_0_2025_DE.zip` oder `BLS_4_0_Daten_2025_DE.xlsx` | Bundeslebensmittelschlüssel 4.0, über 7.100 deutsche Lebensmittel | [blsdb.de](https://blsdb.de), Max Rubner-Institut |
| `*.json` | USDA FoodData Central (Foundation Foods, SR Legacy), englische Namen | [fdc.nal.usda.gov](https://fdc.nal.usda.gov/download-datasets) |

Die Dateien kommen nie ins Repo (`.gitignore`). Lizenzen und Quellenangaben: [`docs/datenquellen.md`](../docs/datenquellen.md).

Markenprodukte kommen nicht von hier, sondern aus Open Food Facts: über den Barcode oder mit dem Knopf
„Bei Open Food Facts suchen“ in der Suche.
