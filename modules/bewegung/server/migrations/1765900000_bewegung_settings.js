/// <reference path="../pb_data/types.d.ts" />

// bewegung_settings: Einstellungen des Moduls pro Person. Die ID ist die ID der Person
// (wie core_profiles, Entscheidung 19), damit offline auf zwei Geräten nur ein Datensatz entsteht.
// weekly_goal: Trainings pro Woche, selbst gesetzt (1–7). beep_off: Piepton im Timer aus (Standard an).

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "bewegung_settings",
        listRule: OWN,
        viewRule: OWN,
        createRule: ME + " && @request.body.user = @request.auth.id",
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "weekly_goal", type: "number", min: 1, max: 7, onlyInt: true, required: true },
          { name: "beep_off", type: "bool" },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE UNIQUE INDEX idx_bewegung_settings_user ON bewegung_settings (user)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("bewegung_settings"))
  },
)
