/// <reference path="../pb_data/types.d.ts" />

// Strecke und mittlere Leistung für Trainings mit Zeit (Live-Stoppuhr, Entscheidung 44). Beides optional,
// nur zur Anzeige; der Verbrauch bleibt (MET − 1) × kg × Stunden (docs/berechnungen.md).
// distance_m: ganze Meter (0 bis 1000 km), watts: ganze Watt (0 bis 2000).

migrate(
  (app) => {
    const c = app.findCollectionByNameOrId("bewegung_entries")
    c.fields.add(new NumberField({ name: "distance_m", min: 0, max: 1000000, onlyInt: true }))
    c.fields.add(new NumberField({ name: "watts", min: 0, max: 2000, onlyInt: true }))
    app.save(c)
  },
  (app) => {
    const c = app.findCollectionByNameOrId("bewegung_entries")
    c.fields.removeByName("distance_m")
    c.fields.removeByName("watts")
    app.save(c)
  },
)
