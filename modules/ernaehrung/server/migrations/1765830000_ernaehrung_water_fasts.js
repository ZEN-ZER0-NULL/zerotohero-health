/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_water: getrunkene Menge je Eintrag und lokalem Tag (Regel 12).
// ernaehrung_fasts: Fastenzeiten. start/end als Zeitpunkt in ms (end = 0: läuft noch),
// date = lokaler Tag des Beginns. Ein Fasten über Mitternacht bleibt ein Eintrag.
// ernaehrung_settings: Wasser ein (Standard) oder aus, Fasten aus (Standard) oder ein, Fastenziel in Stunden.

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"
const RULES = {
  listRule: OWN,
  viewRule: OWN,
  createRule: ME + " && @request.body.user = @request.auth.id",
  updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
  deleteRule: OWN,
}

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const user = { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true }
    const stamps = [
      { name: "changed", type: "number", min: 0, onlyInt: true },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ]
    const day = { name: "date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" }

    app.save(
      new Collection({
        type: "base",
        name: "ernaehrung_water",
        ...RULES,
        fields: [user, day, { name: "ml", type: "number", required: true, min: 1, max: 5000, onlyInt: true }, ...stamps],
        indexes: ["CREATE INDEX idx_ernaehrung_water_user_date ON ernaehrung_water (user, date)"],
      }),
    )
    app.save(
      new Collection({
        type: "base",
        name: "ernaehrung_fasts",
        ...RULES,
        fields: [
          user,
          day,
          { name: "start", type: "number", required: true, min: 1, onlyInt: true },
          { name: "end", type: "number", min: 0, onlyInt: true },
          { name: "goal_hours", type: "number", min: 1, max: 72, onlyInt: true },
          ...stamps,
        ],
        indexes: ["CREATE INDEX idx_ernaehrung_fasts_user ON ernaehrung_fasts (user, start)"],
      }),
    )

    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    settings.fields.add(new BoolField({ name: "water_off" }))
    settings.fields.add(new BoolField({ name: "fasting" }))
    settings.fields.add(new NumberField({ name: "fast_hours", min: 0, max: 72, onlyInt: true }))
    app.save(settings)
  },
  (app) => {
    for (const n of ["ernaehrung_fasts", "ernaehrung_water"]) app.delete(app.findCollectionByNameOrId(n))
    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    for (const f of ["water_off", "fasting", "fast_hours"]) settings.fields.removeByName(f)
    app.save(settings)
  },
)
