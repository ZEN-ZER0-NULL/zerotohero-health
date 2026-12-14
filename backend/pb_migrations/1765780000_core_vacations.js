/// <reference path="../pb_data/types.d.ts" />

// core_vacations: Urlaubsmodus (Etappe 5). Zeitraum in lokalen Tagen (Regel 12), beide Enden
// eingeschlossen. Urlaubstage pausieren die Streaks aller Module und die Erinnerungen.

const OWN = '@request.auth.id != "" && user = @request.auth.id'
const DATE = "^\\d{4}-\\d{2}-\\d{2}$"

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    app.save(
      new Collection({
        type: "base",
        name: "core_vacations",
        listRule: OWN,
        viewRule: OWN,
        createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
        updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
        deleteRule: OWN,
        fields: [
          { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
          { name: "from", type: "text", required: true, pattern: DATE },
          { name: "to", type: "text", required: true, pattern: DATE },
          { name: "changed", type: "number", min: 0, onlyInt: true },
          { name: "created", type: "autodate", onCreate: true },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
        indexes: ["CREATE INDEX idx_core_vacations_user ON core_vacations (user)"],
      }),
    )
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("core_vacations"))
  },
)
