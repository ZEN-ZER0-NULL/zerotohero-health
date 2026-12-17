// Erzeugt die Screenshots im README mit Beispieldaten auf einer frischen Instanz.
// Aufruf im Ordner web: PB_BIN=/pfad/zu/pocketbase npm run screenshots
import { test, expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

// Beispieldaten nach Berliner Kalendertag, wie im Browser (Regel 12)
process.env.TZ = 'Europe/Berlin'

const out = (name: string) => fileURLToPath(new URL(`../../../docs/screenshots/${name}.png`, import.meta.url))
const pad = (n: number) => String(n).padStart(2, '0')
const day = (offset: number) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Navigation' }).getByRole('button', { name, exact: true })

async function api(page: Page, collection: string, rows: Record<string, unknown>[]) {
  await page.evaluate(
    async ([collection, rows]) => {
      const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
      for (const row of rows) {
        const r = await fetch(`/api/collections/${collection}/records`, {
          method: 'POST',
          headers: { Authorization: a.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: a.record.id, changed: Date.now(), ...row }),
        })
        if (!r.ok) throw new Error(await r.text())
      }
    },
    [collection, rows] as const,
  )
}

test('Screenshots fürs README', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(`demo-${Date.now()}@example.test`)
  await page.getByLabel(/Passwort/).fill('passwort-12345')
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByRole('button', { name: 'Verstanden' }).click()
  await page.getByLabel('Geburtsjahr').fill('1988')
  await page.getByRole('button', { name: 'weiblich' }).click()
  await page.getByLabel('Größe in cm').fill('170')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('74')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'abnehmen' }).click()
  await page.getByLabel('Zielgewicht in kg (optional)').fill('68')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Ernährung: aus' }).click()
  await page.getByRole('button', { name: 'Bewegung: aus' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  for (let i = 0; i < 5; i++) await page.getByRole('group').nth(i).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  for (let i = 0; i < 4; i++) await page.getByRole('group').nth(i).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Mischkost' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(nav(page, 'Ernährung')).toBeVisible()

  // Beispieldaten der letzten drei Wochen
  const weights = []
  const meals = []
  const trainings = []
  const water = []
  for (let o = -21; o <= 0; o++) {
    if (o % 3 === 0 && o < 0) weights.push({ date: day(o), weight_kg: Math.round((74 - o * 0.06 + (o % 2) * 0.1) * 10) / 10 })
    if (o !== -9) {
      meals.push({ name: 'Haferflocken mit Beeren', date: day(o), meal: 'breakfast', amount: 250, unit: 'g', kcal: 380, protein: 14, fat: 8, carbs: 60 })
      meals.push({ name: 'Linsensuppe', date: day(o), meal: 'lunch', amount: 400, unit: 'g', kcal: 520, protein: 28, fat: 12, carbs: 70 })
      if (o < 0) meals.push({ name: 'Vollkornbrot mit Käse', date: day(o), meal: 'dinner', amount: 150, unit: 'g', kcal: 480, protein: 22, fat: 18, carbs: 50 })
      water.push({ date: day(o), ml: o < 0 ? 1800 : 750 })
    }
    if ([-20, -18, -16, -13, -11, -9, -6, -4, -2, 0].includes(o)) {
      trainings.push({ date: day(o), exercise: 'ergometer', name: 'Fahrradergometer', measure: 'duration', intensity: 'moderate', code: '01220', met: 6, minutes: 35, kcal: 240 })
    }
  }
  await api(page, 'core_weights', weights)
  await api(page, 'ernaehrung_entries', meals)
  await api(page, 'ernaehrung_water', water)
  await api(page, 'bewegung_entries', trainings)
  await api(page, 'core_metrics', [{ date: day(-28), key: 'bewegung.wochenziel', value: 3, unit: 'Trainings', source_module: 'bewegung' }])
  await page.reload()
  await expect(page.getByRole('region', { name: 'Streaks' })).toBeVisible()
  await page.waitForTimeout(1500)

  await nav(page, 'Start').click()
  await page.screenshot({ path: out('heute') })
  // weiter unten: Streaks und Wochenbericht
  await page.getByRole('region', { name: 'Streaks' }).evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80))
  await page.waitForTimeout(300)
  await page.screenshot({ path: out('streaks') })
  await nav(page, 'Ernährung').click()
  await page.waitForTimeout(800)
  await page.screenshot({ path: out('ernaehrung') })
  await nav(page, 'Bewegung').click()
  await page.waitForTimeout(800)
  await page.screenshot({ path: out('bewegung') })
  await nav(page, 'Kalender').click()
  await page.getByTestId(`day-${day(-1)}`).click()
  await page.waitForTimeout(800)
  await page.screenshot({ path: out('kalender') })
})
