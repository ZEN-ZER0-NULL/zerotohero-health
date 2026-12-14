/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_entries: Einträge pro Mahlzeit und lokalem Kalendertag (Regel 12).
// Die Nährwerte rechnet das Gerät beim Eintragen aus (auch offline) und speichert sie mit,
// damit spätere Änderungen am Lebensmittel alte Tage nicht verändern.
// Schnelleintrag: ohne Lebensmittel, nur kcal.
// ernaehrung_favorites: Lieblings-Lebensmittel der Person.

const ME = '@request.auth.id != ""'
const OWN = ME + " && user = @request.auth.id"
const OWN_RULES = {
  listRule: OWN,
  viewRule: OWN,
  createRule: ME + " && @request.body.user = @request.auth.id",
  updateRule: OWN + " && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
  deleteRule: OWN,
}

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users")
    const foods = app.findCollectionByNameOrId("ernaehrung_foods")
    const user = { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true }
    const stamps = [
      { name: "changed", type: "number", min: 0, onlyInt: true },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ]
    const total = (name) => ({ name, type: "number", min: 0, max: 100000 })

    const entries = new Collection({
      type: "base",
      name: "ernaehrung_entries",
      ...OWN_RULES,
      fields: [
        user,
        // leer = Schnelleintrag oder Lebensmittel inzwischen gelöscht
        { name: "food", type: "relation", collectionId: foods.id, maxSelect: 1, cascadeDelete: false },
        { name: "name", type: "text", required: true, max: 300 },
        { name: "date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        { name: "meal", type: "select", required: true, maxSelect: 1, values: ["breakfast", "lunch", "dinner", "snack"] },
        { name: "amount", type: "number", min: 0, max: 100000 },
        { name: "unit", type: "select", maxSelect: 1, values: ["g", "ml"] },
        total("kcal"),
        total("protein"),
        total("fat"),
        total("carbs"),
        total("sugar"),
        total("fiber"),
        total("salt"),
        ...stamps,
      ],
      indexes: ["CREATE INDEX idx_ernaehrung_entries_user_date ON ernaehrung_entries (user, date)"],
    })
    app.save(entries)

    const favorites = new Collection({
      type: "base",
      name: "ernaehrung_favorites",
      ...OWN_RULES,
      fields: [user, { name: "food", type: "relation", required: true, collectionId: foods.id, maxSelect: 1, cascadeDelete: true }, ...stamps],
      indexes: ["CREATE INDEX idx_ernaehrung_favorites_user ON ernaehrung_favorites (user)"],
    })
    app.save(favorites)
  },
  (app) => {
    for (const name of ["ernaehrung_favorites", "ernaehrung_entries"]) app.delete(app.findCollectionByNameOrId(name))
  },
)
