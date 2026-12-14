/// <reference path="../pb_data/types.d.ts" />

// core_modules: welche Module es auf dieser Instanz gibt (Entscheidung 9, Admin-Ebene).
// Kein Eintrag = Modul ist an. Nur Nutzer mit der Rolle admin ändern das.

const ADMIN = '@request.auth.role = "admin"'

migrate(
  (app) => {
    const modules = new Collection({
      type: "base",
      name: "core_modules",
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: ADMIN,
      updateRule: ADMIN + " && (@request.body.module:isset = false || @request.body.module = module)",
      deleteRule: ADMIN,
      fields: [
        { name: "module", type: "text", required: true, max: 50, pattern: "^[a-z][a-z0-9_]*$" },
        { name: "enabled", type: "bool" },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_core_modules_module ON core_modules (module)"],
    })
    app.save(modules)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("core_modules"))
  },
)
