/// <reference path="../pb_data/types.d.ts" />

// bewegung_exercises: eigene Übungen, nur für die eigene Person (Entscheidung 34).
// Der Startkatalog liegt im Code (modules/bewegung/katalog.ts), nicht in der Datenbank.
// levels: Code einer Compendium-Aktivität je Intensität, z. B. {"light":"02024","moderate":"02022"}.

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "bewegung_exercises",
        listRule: OWN,
        viewRule: OWN,
        createRule: ME + " && @request.body.user = @request.auth.id",
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "name", type: "text", required: true, max: 80 },
          { name: "measure", type: "select", required: true, maxSelect: 1, values: ["reps", "hold", "duration"] },
          { name: "levels", type: "json", required: true, maxSize: 500 },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_bewegung_exercises_user ON bewegung_exercises (user)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("bewegung_exercises"))
  },
)
