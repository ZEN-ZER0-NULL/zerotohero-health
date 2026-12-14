/// <reference path="../pb_data/types.d.ts" />

// Zero to Hero Health: Grundschema des Kerns.
// - users.role: "user" oder "admin" (Admin in der App, nicht der PocketBase-Superuser)
// - core_metrics: Kennzahlen-Tabelle für den Austausch zwischen Modulen (Entscheidungen 3 und 8)

const OWN = '@request.auth.id != "" && user = @request.auth.id'

migrate(
  (app) => {
    // --- users -----------------------------------------------------------------
    const users = app.findCollectionByNameOrId("users")
    users.fields.add(new SelectField({ name: "role", maxSelect: 1, values: ["user", "admin"] }))
    // Eigene Person sehen; Admins sehen alle Konten, um Rollen zu verwalten.
    users.listRule = 'id = @request.auth.id || @request.auth.role = "admin"'
    users.viewRule = 'id = @request.auth.id || @request.auth.role = "admin"'
    // Neue Konten sind immer "user" (der Hook setzt den Wert, die Regel verbietet alles andere).
    users.createRule = '@request.body.role:isset = false || @request.body.role = "user"'
    // Eigene Daten ändern, aber nie die eigene Rolle. Nur Admins ändern Rollen.
    users.updateRule =
      '(id = @request.auth.id && @request.body.role:isset = false) || @request.auth.role = "admin"'
    users.deleteRule = "id = @request.auth.id"
    app.save(users)

    // --- core_metrics ----------------------------------------------------------
    const metrics = new Collection({
      type: "base",
      name: "core_metrics",
      listRule: OWN,
      viewRule: OWN,
      createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
      updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
      deleteRule: OWN,
      fields: [
        { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
        // lokaler Kalendertag, nie UTC (Regel 12)
        { name: "date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        // modul.kennzahl, z. B. bewegung.verbrauch_kcal (Entscheidung 8)
        { name: "key", type: "text", required: true, max: 100, pattern: "^[a-z][a-z0-9_]*\\.[a-z][a-z0-9_]*$" },
        { name: "value", type: "number", required: true },
        { name: "unit", type: "text", max: 20 },
        { name: "source_module", type: "text", required: true, max: 50, pattern: "^[a-z][a-z0-9_]*$" },
        { name: "created", type: "autodate", onCreate: true },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_metrics_user_date_key ON core_metrics (user, date, key)"],
    })
    app.save(metrics)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("core_metrics"))
    const users = app.findCollectionByNameOrId("users")
    users.fields.removeByName("role")
    app.save(users)
  },
)
