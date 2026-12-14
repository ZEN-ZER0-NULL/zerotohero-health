/// <reference path="../pb_data/types.d.ts" />

// Feld `changed` für den Abgleich (Entscheidung 17): Zeitpunkt der Änderung auf dem Gerät
// in Millisekunden. Der Hook in main.pb.js lehnt ältere Stände ab; die letzte Änderung gewinnt.
// Jede Tabelle, die über die Offline-Warteschlange geschrieben wird, bekommt dieses Feld.

migrate(
  (app) => {
    const metrics = app.findCollectionByNameOrId("core_metrics")
    metrics.fields.add(new NumberField({ name: "changed", min: 0, onlyInt: true }))
    app.save(metrics)
  },
  (app) => {
    const metrics = app.findCollectionByNameOrId("core_metrics")
    metrics.fields.removeByName("changed")
    app.save(metrics)
  },
)
