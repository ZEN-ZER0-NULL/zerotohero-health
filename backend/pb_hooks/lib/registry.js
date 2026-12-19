// Automatisch erzeugt aus modules/*/modul.ts (web/scripts/modules.ts). Nicht bearbeiten.
// metrics: Kennzahlen, die jedes Modul in core_metrics schreiben darf.
// reminders: Erinnerungen der Module für den Versand per Push.
module.exports = {
  metrics: {
  "bewegung": [
    "bewegung.verbrauch_kcal",
    "bewegung.minuten",
    "bewegung.wochenziel"
  ],
  "ernaehrung": [
    "ernaehrung.kcal",
    "ernaehrung.wasser_ml",
    "ernaehrung.selbstgekocht"
  ]
},
  reminders: {
  "bewegung.training": {
    "module": "bewegung",
    "title": "Training",
    "text": "Heute ist noch kein Training eingetragen.",
    "time": "18:00",
    "unless": "bewegung.minuten"
  },
  "ernaehrung.tracken": {
    "module": "ernaehrung",
    "title": "Kalorien tracken",
    "text": "Heute ist noch nichts getrackt. Magst du dein Essen eintragen?",
    "time": "19:00",
    "unless": "ernaehrung.kcal"
  },
  "ernaehrung.wasser": {
    "module": "ernaehrung",
    "title": "Wasser",
    "text": "Heute ist noch kein Wasser eingetragen.",
    "time": "15:00",
    "unless": "ernaehrung.wasser_ml"
  }
},
}
