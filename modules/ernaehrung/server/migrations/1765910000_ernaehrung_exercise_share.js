/// <reference path="../pb_data/types.d.ts" />

// ernaehrung_settings.exercise_share: Anteil des Trainingsverbrauchs (Kennzahl bewegung.verbrauch_kcal),
// der ins Tagesbudget fließt (Entscheidung 4). Leer = Standard 50 %, "0" = aus.
// Als Auswahl statt Zahl, weil PocketBase eine Zahl 0 nicht von „nicht gesetzt“ unterscheidet.

migrate(
  (app) => {
    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    settings.fields.add(new SelectField({ name: "exercise_share", maxSelect: 1, values: ["0", "25", "50", "75", "100"] }))
    app.save(settings)
  },
  (app) => {
    const settings = app.findCollectionByNameOrId("ernaehrung_settings")
    settings.fields.removeByName("exercise_share")
    app.save(settings)
  },
)
