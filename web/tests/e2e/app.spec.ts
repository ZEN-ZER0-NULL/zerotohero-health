import { test, expect, type Page } from '@playwright/test'

const password = 'passwort-12345'

/** Einrichtung nach der ersten Anmeldung durchlaufen (Gewicht 80 kg für heute). */
async function setup(page: Page) {
  await expect(page.getByRole('heading', { name: 'Über dich' })).toBeVisible({ timeout: 10_000 })
  await page.getByLabel('Geburtsjahr').fill('1990')
  await page.getByRole('button', { name: 'männlich' }).click()
  await page.getByLabel('Größe in cm').fill('175')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('80')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Gewicht halten' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('heading', { name: 'Deine Module' })).toBeVisible()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('iOS 16.4')).toBeVisible()
  await page.getByRole('button', { name: 'Fertig' }).click()
}

async function register(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await setup(page)
  await expect(page.getByTestId('dashboard-empty')).toBeVisible({ timeout: 10_000 })
  return email
}

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Navigation' }).getByRole('button', { name, exact: true })

test('Konto anlegen, abmelden, wieder anmelden', async ({ page }) => {
  const email = await register(page)
  await expect(page.getByText('Noch keine Module aktiv.')).toBeVisible()

  await nav(page, 'Konto').click()
  await expect(page.getByText(email)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Konto' })).toContainText('Rolle: Nutzer')
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()

  // falsches Passwort
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill('falsch-falsch')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.')

  await page.getByLabel('Passwort').fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()

  // Anmeldung bleibt nach dem Neuladen erhalten
  await page.reload()
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()
})

test('Manifest heißt „Zero to Hero Health“', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest')
  expect(res.ok()).toBe(true)
  expect((await res.json()).name).toBe('Zero to Hero Health')
})

test('App startet ohne Netz', async ({ page, context }) => {
  await register(page)
  // warten, bis der Service Worker die Seite kontrolliert
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.ready
    return !!reg.active && !!navigator.serviceWorker.controller
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()
  await expect(page.getByTestId('sync-status')).toHaveText('Offline')
  await context.setOffline(false)
})

test('Keine Anfragen an fremde Server, keine Cookies von Dritten', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const foreign: string[] = []
  context.on('request', (r) => {
    const u = new URL(r.url())
    if (u.protocol.startsWith('http') && u.origin !== origin) foreign.push(r.url())
  })
  await register(page)
  await nav(page, 'Konto').click()
  await nav(page, 'Start').click()
  await page.reload()
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()
  expect(foreign).toEqual([])
  const host = new URL(origin).hostname
  const cookies = await context.cookies()
  expect(cookies.filter((c) => !host.endsWith(c.domain.replace(/^\./, '')))).toEqual([])
})

test('Admin sieht die Module der Instanz, normale Nutzer nicht', async ({ page, request }) => {
  const email = await register(page)
  await nav(page, 'Konto').click()
  await expect(page.getByRole('region', { name: 'Module dieser Instanz' })).toHaveCount(0)

  // Betreiber macht das Konto zum Admin
  const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
    data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
  })).json()
  const headers = { Authorization: su.token }
  const users = await (await request.get(`/api/collections/users/records?filter=${encodeURIComponent(`email="${email}"`)}`, { headers })).json()
  await request.patch(`/api/collections/users/records/${users.items[0].id}`, { headers, data: { role: 'admin' } })

  // neu anmelden, damit die Rolle im Login steht
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await nav(page, 'Konto').click()
  const section = page.getByRole('region', { name: 'Module dieser Instanz' })
  await expect(section).toBeVisible()
  await expect(section.getByRole('button', { name: 'Ernährung: an' })).toBeVisible()

  // Datensicherung: Zeitplan, Stand, Hinweis auf externe Kopie
  const backups = page.getByRole('region', { name: 'Datensicherung' })
  await expect(backups).toContainText('03:00 UTC')
  await expect(backups.getByTestId('backup-last')).toHaveText(/^(Noch kein Backup|Letztes Backup)/)
  await expect(backups.getByRole('note')).toContainText('außerhalb des Servers')
})

test('Gewicht eintragen, ändern, vom Server laden', async ({ page }) => {
  await register(page)
  // Gewicht aus der Einrichtung; löschen führt zum leeren Zustand
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 80,0 kg')
  await page.getByRole('button', { name: /^Eintrag vom .* löschen$/ }).click()
  await expect(page.getByTestId('weight-empty')).toBeVisible()
  await page.getByLabel('Gewicht in kg').fill('92,4')
  await page.getByRole('button', { name: 'Eintragen' }).click()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 92,4 kg')
  await expect(page.getByTestId('week-avg')).toContainText('92,4 kg')
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')
  // gleicher Tag: ändern statt neu anlegen
  await page.getByLabel('Gewicht in kg').fill('92,0')
  await page.getByRole('button', { name: 'Ändern' }).click()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 92,0 kg')
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')
  // Server hat den Wert: lokale Daten löschen und neu laden
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('zth'); q.onsuccess = q.onerror = q.onblocked = () => r(null) }))
  await page.reload()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 92,0 kg')
  // ungültige Eingabe
  await page.getByLabel('Gewicht in kg').fill('5')
  await page.getByRole('button', { name: 'Ändern' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bitte ein Gewicht zwischen 20 und 500 kg eingeben.')
})

test('Gewicht offline eintragen, später abgleichen; Abmelden warnt bei wartenden Änderungen', async ({ page, context }) => {
  await register(page)
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active && !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.getByLabel('Gewicht in kg').fill('88,8')
  await page.getByRole('button', { name: 'Ändern' }).click()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 88,8 kg')
  await expect(page.getByTestId('sync-status')).toHaveText(/Offline|1 wartend/)

  // offline neu laden: Wert kommt aus IndexedDB
  await page.reload()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 88,8 kg')

  // Abmelden abbrechen: Daten bleiben
  await nav(page, 'Konto').click()
  page.once('dialog', (d) => d.dismiss())
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible()

  // wieder online: abgleichen
  await context.setOffline(false)
  await page.getByTestId('sync-status').click()
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')
  await nav(page, 'Start').click()
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('zth'); q.onsuccess = q.onerror = q.onblocked = () => r(null) }))
  await page.reload()
  await expect(page.getByTestId('weight-today')).toHaveText('Heute: 88,8 kg')

  // Abmelden ohne wartende Änderungen: keine Rückfrage, lokale Daten weg
  let asked = false
  page.on('dialog', (d) => ((asked = true), d.dismiss()))
  await nav(page, 'Konto').click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  expect(asked).toBe(false)
  const left = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const q = indexedDB.open('zth')
        q.onsuccess = () => {
          const tx = q.result.transaction(['records', 'outbox'])
          const a = tx.objectStore('records').count()
          const b = tx.objectStore('outbox').count()
          tx.oncomplete = () => resolve(a.result + b.result)
        }
      }),
  )
  expect(left).toBe(0)
})

test('Admin schließt die Registrierung, lädt ein, vergibt Rollen', async ({ page, request, browser }) => {
  const email = await register(page)
  const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
    data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
  })).json()
  const headers = { Authorization: su.token }
  const users = await (await request.get(`/api/collections/users/records?filter=${encodeURIComponent(`email="${email}"`)}`, { headers })).json()
  await request.patch(`/api/collections/users/records/${users.items[0].id}`, { headers, data: { role: 'admin' } })
  await nav(page, 'Konto').click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await nav(page, 'Konto').click()

  const signup = page.getByRole('region', { name: 'Registrierung' })
  try {
    await signup.getByRole('button', { name: 'Freie Registrierung: an' }).click()
    await expect(signup.getByRole('button', { name: 'Freie Registrierung: aus' })).toBeVisible()

    await signup.getByLabel('Notiz (z. B. für wen)').fill('Für Ben')
    await signup.getByRole('button', { name: 'Einladung erstellen' }).click()
    const link = await signup.getByRole('textbox', { name: 'Link kopieren' }).inputValue()
    expect(link).toMatch(/#einladung=[A-Za-z0-9]{32}$/)

    // ohne Einladung: kein Registrieren-Knopf
    const other = await browser.newContext()
    const guest = await other.newPage()
    await guest.goto('/')
    await expect(guest.getByTestId('invite-only')).toBeVisible()
    await expect(guest.getByRole('button', { name: 'Noch kein Konto? Registrieren' })).toHaveCount(0)

    // mit Einladung
    const ben = `ben-${Date.now()}@example.test`
    await guest.goto(link)
    await expect(guest.getByTestId('invited')).toBeVisible()
    await guest.getByLabel('E-Mail').fill(ben)
    await guest.getByLabel(/Passwort/).fill(password)
    await guest.getByRole('button', { name: 'Registrieren' }).click()
    await setup(guest)
    await expect(guest.getByTestId('dashboard-empty')).toBeVisible({ timeout: 10_000 })
    expect(new URL(guest.url()).hash).toBe('')

    // derselbe Link ein zweites Mal
    const third = await (await browser.newContext()).newPage()
    await third.goto(link)
    await expect(third.getByRole('alert')).toHaveText('Diese Einladung ist ungültig, abgelaufen oder schon benutzt. Frag nach einer neuen.')
    await other.close()
    await third.context().close()

    // Admin sieht: benutzt, neues Konto, Rolle vergeben
    await page.reload()
    await nav(page, 'Konto').click()
    await expect(page.getByTestId('invites')).toContainText('benutzt')
    const accounts = page.getByRole('region', { name: 'Konten' })
    await accounts.getByRole('button', { name: `Rolle von ${ben}: Nutzer` }).click()
    await expect(accounts.getByRole('button', { name: `Rolle von ${ben}: Admin` })).toBeVisible()
  } finally {
    // andere Tests registrieren frei
    const s = await (await request.get('/api/collections/core_settings/records', { headers })).json()
    await request.patch(`/api/collections/core_settings/records/${s.items[0].id}`, { headers, data: { value: true } })
  }
})

test('Einrichtung prüft Eingaben; Profil änderbar; Einrichtung erneut starten', async ({ page }) => {
  const email = `e2e-${Date.now()}-p@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()

  // leere Pflichtfelder und Grenzen
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Bitte ein Geburtsjahr ab 1900 eingeben. Die App ist ab 16 Jahren.')).toBeVisible()
  await expect(page.getByText('Bitte eine Auswahl treffen.')).toBeVisible()
  await page.getByLabel('Geburtsjahr').fill('1850')
  await page.getByRole('button', { name: 'männlich' }).click()
  await page.getByLabel('Größe in cm').fill('300')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByText('Bitte eine Größe zwischen 100 und 250 cm eingeben.')).toBeVisible()
  await expect(page.getByText('Gefragt ist deshalb nur das biologische Geschlecht')).toBeVisible()

  // abbrechen gibt es nicht: neu laden führt wieder in die Einrichtung
  await page.reload()
  await setup(page)
  await expect(page.getByTestId('dashboard-empty')).toBeVisible()

  // Profil ändern
  await nav(page, 'Konto').click()
  const form = page.getByRole('form', { name: 'Profil' })
  await expect(form.getByLabel('Größe in cm')).toHaveValue('175')
  await form.getByLabel('Größe in cm').fill('99')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form.getByText('Bitte eine Größe zwischen 100 und 250 cm eingeben.')).toBeVisible()
  await form.getByLabel('Größe in cm').fill('176,5')
  await form.getByRole('button', { name: 'abnehmen' }).click()
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form.getByRole('status')).toHaveText('Gespeichert.')
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')

  // vom Server: lokale Daten löschen und neu laden
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('zth'); q.onsuccess = q.onerror = q.onblocked = () => r(null) }))
  await page.reload()
  await nav(page, 'Konto').click()
  await expect(form.getByLabel('Größe in cm')).toHaveValue('176,5')
  await expect(form.getByRole('button', { name: 'abnehmen' })).toHaveAttribute('aria-pressed', 'true')

  // Einrichtung erneut, mit den gespeicherten Werten vorausgefüllt
  await form.getByRole('button', { name: 'Einrichtung erneut starten' }).click()
  await expect(page.getByLabel('Geburtsjahr')).toHaveValue('1990')
  await expect(page.getByLabel('Größe in cm')).toHaveValue('176,5')
})

test('Alle Daten herunterladen, dann Konto löschen', async ({ page }) => {
  const email = await register(page)
  await nav(page, 'Konto').click()
  const data = page.getByRole('region', { name: 'Deine Daten' })

  const [download] = await Promise.all([page.waitForEvent('download'), data.getByRole('button', { name: 'Alle Daten herunterladen' }).click()])
  expect(download.suggestedFilename()).toMatch(/^zerotohero-health-export-\d{4}-\d{2}-\d{2}\.json$/)
  const json = JSON.parse(await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8'))
  expect(json.account.email).toBe(email)
  expect(json.tables.core_weights.map((w: { weight_kg: number }) => w.weight_kg)).toEqual([80])
  expect(json.tables.core_profiles[0].birth_year).toBe(1990)
  expect(JSON.stringify(json)).not.toContain('password')

  // Löschen erst nach Bestätigung mit der eigenen E-Mail
  await data.getByRole('button', { name: 'Konto löschen' }).click()
  const final = data.getByRole('button', { name: 'Konto endgültig löschen' })
  await expect(final).toBeDisabled()
  await data.getByLabel('Zum Bestätigen deine E-Mail eingeben').fill('falsch@example.test')
  await expect(final).toBeDisabled()
  await data.getByLabel('Zum Bestätigen deine E-Mail eingeben').fill(email)
  await final.click()
  await expect(page.getByRole('status')).toHaveText('Dein Konto und alle Daten sind gelöscht.')
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()

  // Anmeldung mit dem gelöschten Konto scheitert
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.')
})

test('Modulwahl: Ernährung wählen, Sicherheitsfragen beantworten, im Profil wieder abwählen', async ({ page }) => {
  const email = `e2e-${Date.now()}-m@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByLabel('Geburtsjahr').fill('1990')
  await page.getByRole('button', { name: 'weiblich' }).click()
  await page.getByLabel('Größe in cm').fill('168')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('70')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Gewicht halten' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()

  // Ernährung wählen: Schritt des Moduls erscheint
  await page.getByRole('button', { name: 'Ernährung: aus' }).click()
  await expect(page.getByText(/Schritt 4 von 6/)).toBeVisible()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('heading', { name: 'Vor dem Start' })).toBeVisible()
  // ohne Antworten geht es nicht weiter
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bitte jede Frage mit Ja oder Nein beantworten.')
  const questions = page.getByRole('group')
  for (let i = 0; i < 4; i++) await questions.nth(i).getByRole('button', { name: 'Nein' }).click()
  // „Ja“ zeigt den Hinweis des Moduls
  await questions.nth(0).getByRole('button', { name: 'Ja' }).click()
  await expect(page.getByRole('note')).toContainText('kein Kaloriendefizit')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()

  // Menü und Kachel oben unter „Heute“, vor „Fortschritt“
  await expect(nav(page, 'Ernährung')).toBeVisible()
  const budget = page.getByRole('region', { name: 'Kalorienbudget' })
  const progress = page.getByRole('region', { name: 'Fortschritt' })
  await expect(budget).toBeVisible()
  const [yb, yp] = [(await budget.boundingBox())!.y, (await progress.boundingBox())!.y]
  expect(yb).toBeLessThan(yp)

  // im Profil abwählen: Menü und Kachel verschwinden
  await nav(page, 'Konto').click()
  await page.getByRole('region', { name: 'Meine Module' }).getByRole('button', { name: 'Ernährung: an' }).click()
  await expect(nav(page, 'Ernährung')).toHaveCount(0)
  await nav(page, 'Start').click()
  await expect(page.getByRole('region', { name: 'Kalorienbudget' })).toHaveCount(0)
})

/** Registrieren und dabei das Modul Ernährung wählen. */
async function registerWithNutrition(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByLabel('Geburtsjahr').fill('1990')
  await page.getByRole('button', { name: 'männlich' }).click()
  await page.getByLabel('Größe in cm').fill('175')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('80')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Gewicht halten' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Ernährung: aus' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  const questions = page.getByRole('group')
  for (let i = 0; i < 4; i++) await questions.nth(i).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(nav(page, 'Ernährung')).toBeVisible()
}

test('Lebensmittel: Barcode über den eigenen Server, eigene Fassung, eigenes Lebensmittel, Suche', async ({ page, baseURL }) => {
  // keine Anfrage verlässt den eigenen Server (Regel 6)
  const foreign: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url())
  })
  await registerWithNutrition(page)
  await nav(page, 'Ernährung').click()
  await expect(page.getByText('Noch keine eigenen Lebensmittel.')).toBeVisible()

  // Barcode von Hand eintippen: der Server fragt Open Food Facts (hier ein Ersatz)
  await page.getByRole('button', { name: 'Barcode scannen' }).click()
  const scan = page.getByRole('dialog', { name: 'Barcode scannen' })
  await scan.getByLabel('Code eintippen').fill('4000000000001')
  await scan.getByRole('button', { name: 'Suchen' }).click()
  const details = page.getByRole('dialog', { name: 'Haferdrink' })
  await expect(details).toContainText('Open Food Facts')
  await expect(details.getByTestId('citation')).toContainText('ODbL')
  await expect(details.getByLabel('Nutri-Score B')).toBeVisible()
  await expect(details.getByRole('row', { name: /Energie/ })).toContainText('46')

  // eigene Fassung mit korrigiertem Wert
  await details.getByRole('button', { name: 'Eigene Fassung anlegen' }).click()
  const form = page.getByRole('dialog', { name: 'Neues Lebensmittel' })
  await expect(form.getByLabel('Name')).toHaveValue('Haferdrink')
  await form.getByLabel('Energie (kcal)').fill('50')
  await form.getByRole('button', { name: 'Speichern' }).click()
  const mine = page.getByRole('region', { name: 'Meine Lebensmittel' })
  await expect(mine.getByRole('button', { name: /Haferdrink.*50 kcal/ })).toBeVisible()

  // Suche: die eigene Fassung verdeckt das Original
  await page.getByLabel('Lebensmittel suchen').fill('hafer')
  const results = page.getByRole('list', { name: 'Lebensmittel' })
  await expect(results.getByRole('button')).toHaveCount(1)
  await expect(results.getByRole('button')).toContainText('eigenes')

  // unbekannter Barcode: Formular mit vorausgefülltem Code
  await page.getByLabel('Lebensmittel suchen').fill('')
  await page.getByRole('button', { name: 'Barcode scannen' }).click()
  await scan.getByLabel('Code eintippen').fill('4000000000099')
  await scan.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.getByText(/Zum Barcode 4000000000099 gibt es noch keine Daten/)).toBeVisible()
  await expect(form.getByLabel('Barcode (optional)')).toHaveValue('4000000000099')
  await form.getByLabel('Name').fill('Omas Linsensuppe')
  await form.getByLabel('Energie (kcal)').fill('90,5')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(mine.getByRole('button', { name: /Omas Linsensuppe/ })).toBeVisible()

  // bleibt nach dem Neuladen erhalten
  await page.reload()
  await nav(page, 'Ernährung').click()
  await expect(mine.getByRole('button')).toHaveCount(2)
  expect(foreign).toEqual([])
})
