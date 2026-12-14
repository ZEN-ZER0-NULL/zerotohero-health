/// <reference path="../pb_data/types.d.ts" />

// Entscheidung 23: Biologisches Geschlecht nur männlich oder weiblich, keine Angabe entfällt.
// Profile mit „keine Angabe“ verlieren den Wert und durchlaufen die Einrichtung erneut.

migrate(
  (app) => {
    for (const r of app.findRecordsByFilter("core_profiles", "sex = 'unspecified'", "", 0, 0)) {
      r.set("sex", "")
      r.set("onboarded", false)
      app.save(r)
    }
    const col = app.findCollectionByNameOrId("core_profiles")
    col.fields.getByName("sex").values = ["female", "male"]
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId("core_profiles")
    col.fields.getByName("sex").values = ["female", "male", "unspecified"]
    app.save(col)
  },
)
