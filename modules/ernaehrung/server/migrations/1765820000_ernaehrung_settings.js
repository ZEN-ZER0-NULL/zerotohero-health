/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_settings: Einstellungen des Moduls pro Person. Die ID ist die ID der Person
// (wie core_profiles, Entscheidung 19), damit offline auf zwei Geräten nur ein Datensatz entsteht.
// pace: Wunschtempo in kg pro Woche (0 = Standard). kcal_goal: vom Plan-Check bestätigtes Ziel (0 = berechnet).
// plan_start / checked_on: Beginn des Plans und letzter Plan-Check (lokale Tage, Regel 12).

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"
const DAY = "^(\\d{4}-\\d{2}-\\d{2})?$"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "ernaehrung_settings",
        listRule: OWN,
        viewRule: OWN,
        createRule: ME + " && @request.body.user = @request.auth.id",
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "pace", type: "number", min: 0, max: 1 },
          { name: "diet", type: "select", maxSelect: 1, values: ["mixed", "pescetarian", "vegetarian", "vegan"] },
          { name: "avoid", type: "json", maxSize: 2000 },
          { name: "kcal_goal", type: "number", min: 0, max: 10000, onlyInt: true },
          { name: "plan_start", type: "text", pattern: DAY },
          { name: "checked_on", type: "text", pattern: DAY },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE UNIQUE INDEX idx_ernaehrung_settings_user ON ernaehrung_settings (user)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("ernaehrung_settings"))
  },
)
