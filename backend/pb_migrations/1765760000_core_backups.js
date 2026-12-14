/// <reference path="../pb_data/types.d.ts" />

// Nächtliche Backups der ganzen Instanz (Etappe 2): PocketBase-Backups um 03:00 UTC,
// die letzten 7 bleiben. Der Zeitplan läuft in UTC (PocketBase 0.40.6, tools/cron: Standard UTC).
// Ein vom Betreiber geänderter Zeitplan bleibt unberührt.

migrate(
  (app) => {
    const settings = app.settings()
    if (!settings.backups.cron) {
      settings.backups.cron = "0 3 * * *"
      settings.backups.cronMaxKeep = 7
      app.save(settings)
    }
  },
  (app) => {
    const settings = app.settings()
    if (settings.backups.cron === "0 3 * * *") {
      settings.backups.cron = ""
      app.save(settings)
    }
  },
)
