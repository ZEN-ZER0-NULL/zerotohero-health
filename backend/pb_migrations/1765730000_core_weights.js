/// <reference path="../pb_data/types.d.ts" />

// core_weights: Gewichtsverlauf (Etappe 2). Ein Wert pro Person und lokalem Kalendertag.
// Geschrieben über die Offline-Warteschlange, deshalb mit Feld `changed` (Entscheidung 17).

const OWN = '@request.auth.id != "" && user = @request.auth.id'

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const weights = new Collection({
      type: "base",
      name: "core_weights",
      listRule: OWN,
      viewRule: OWN,
      createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
      updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
      deleteRule: OWN,
      fields: [
        { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
        { name: "date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        { name: "weight_kg", type: "number", required: true, min: 20, max: 500 },
        { name: "changed", type: "number", min: 0, onlyInt: true },
        { name: "created", type: "autodate", onCreate: true },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_weights_user_date ON core_weights (user, date)"],
    })
    app.save(weights)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("core_weights"))
  },
)
