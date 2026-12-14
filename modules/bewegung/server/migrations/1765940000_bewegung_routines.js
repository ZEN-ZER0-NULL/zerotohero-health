/// <reference path="../pb_data/types.d.ts" />

// bewegung_routines: eigene Abläufe für den Timer, nur für die eigene Person.
// items: Liste von Übungen mit Sätzen, Wiederholungen oder Sekunden je Satz und Pause danach
// (Aufbau: RoutineItem in modules/bewegung/timer.ts, geprüft in server/lib/checks.js).

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "bewegung_routines",
        listRule: OWN,
        viewRule: OWN,
        createRule: ME + " && @request.body.user = @request.auth.id",
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "name", type: "text", required: true, max: 80 },
          { name: "items", type: "json", required: true, maxSize: 20000 },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_bewegung_routines_user ON bewegung_routines (user)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("bewegung_routines"))
  },
)
