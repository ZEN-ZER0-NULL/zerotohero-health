/// <reference path="../pb_data/types.d.ts" />

// bewegung_entries: Trainings pro lokalem Kalendertag (Regel 12).
// Aktivität (Compendium-Code und MET-Wert) und Verbrauch speichert das Gerät beim Eintragen mit
// (auch offline), damit spätere Änderungen an Übungen oder Gewicht alte Tage nicht verändern.
// kcal = (MET − 1) × kg × Stunden (docs/berechnungen.md); ohne Gewicht 0 und kein Verbrauch.
// exercise: ID der Übung aus dem Katalog im Code oder aus bewegung_exercises (nur zur Anzeige).

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "bewegung_entries",
        listRule: OWN,
        viewRule: OWN,
        createRule: ME + " && @request.body.user = @request.auth.id",
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
          { name: "exercise", type: "text", max: 40 },
          { name: "name", type: "text", required: true, max: 80 },
          { name: "measure", type: "select", required: true, maxSelect: 1, values: ["reps", "hold", "duration"] },
          { name: "intensity", type: "select", required: true, maxSelect: 1, values: ["light", "moderate", "vigorous"] },
          { name: "code", type: "text", required: true, pattern: "^\\d{5}$" },
          { name: "met", type: "number", required: true, min: 1, max: 25 },
          { name: "minutes", type: "number", required: true, min: 1, max: 1440, onlyInt: true },
          { name: "sets", type: "number", min: 0, max: 100, onlyInt: true },
          { name: "reps", type: "number", min: 0, max: 10000, onlyInt: true },
          { name: "seconds", type: "number", min: 0, max: 3600, onlyInt: true },
          { name: "kcal", type: "number", min: 0, max: 20000 },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_bewegung_entries_user_date ON bewegung_entries (user, date)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("bewegung_entries"))
  },
)
