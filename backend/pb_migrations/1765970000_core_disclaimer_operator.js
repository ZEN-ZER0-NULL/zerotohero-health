/// <reference path="../pb_data/types.d.ts" />

// Etappe 5, Datenschutz und Hinweise:
// core_profiles.disclaimer_at: wann die Person den Haftungshinweis bestätigt hat (ms, 0 = noch nicht)
// core_settings "operator": Name und Kontakt des Betreibers für die Seite „Datenschutz“, trägt ein Admin ein

migrate(
  (app) => {
    const profiles = app.findCollectionByNameOrId("core_profiles")
    profiles.fields.add(new NumberField({ name: "disclaimer_at", min: 0, onlyInt: true }))
    app.save(profiles)

    const rec = new Record(app.findCollectionByNameOrId("core_settings"))
    rec.set("key", "operator")
    rec.set("value", { name: "", contact: "" })
    app.save(rec)
  },
  (app) => {
    const profiles = app.findCollectionByNameOrId("core_profiles")
    profiles.fields.removeByName("disclaimer_at")
    app.save(profiles)
    try {
      app.delete(app.findFirstRecordByFilter("core_settings", "key = 'operator'"))
    } catch (_) {}
  },
)
