/// <reference path="../pb_data/types.d.ts" />

// Wochenziel als Kennzahl bewegung.wochenziel, damit der Kern die Streak rechnen kann (Etappe 5,
// Entscheidung 37). goal_date: lokaler Tag, an dem das Ziel gesetzt wurde (vom Gerät, Regel 12).
// Bestehende Einstellungen bekommen als Tag das Datum ihrer Anlage (UTC, einmalig, Annäherung).

migrate(
  (app) => {
    const c = app.findCollectionByNameOrId("bewegung_settings")
    c.fields.add(new TextField({ name: "goal_date", pattern: "^(\\d{4}-\\d{2}-\\d{2})?$" }))
    app.save(c)
    for (const r of app.findAllRecords("bewegung_settings")) {
      const date = r.getString("created").slice(0, 10)
      r.set("goal_date", date)
      app.save(r)
      const m = new Record(app.findCollectionByNameOrId("core_metrics"))
      m.load({ user: r.getString("user"), date, key: "bewegung.wochenziel", source_module: "bewegung", unit: "Trainings", value: r.getInt("weekly_goal") })
      app.save(m)
    }
  },
  (app) => {
    const c = app.findCollectionByNameOrId("bewegung_settings")
    c.fields.removeByName("goal_date")
    app.save(c)
  },
)
