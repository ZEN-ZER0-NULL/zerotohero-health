import { test, expect, type Page } from '@playwright/test'

const password = 'passwort-12345'

/** Einrichtung nach der ersten Anmeldung durchlaufen (Gewicht 80 kg für heute). */
async function setup(page: Page) {
  await expect(page.getByRole('heading', { name: 'Bevor es losgeht' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('kein Medizinprodukt')).toBeVisible()
  await page.getByRole('button', { name: 'Verstanden' }).click()
  await expect(page.getByRole('heading', { name: 'Über dich' })).toBeVisible()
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
  await page.getByRole('button', { name: 'Eintragen', exact: true }).click()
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
  await page.getByRole('button', { name: 'Verstanden' }).click()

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

test('Alle Daten zurücksetzen: Konto bleibt, Einrichtung beginnt neu, keine alten Daten', async ({ page }) => {
  const email = await register(page)
  await nav(page, 'Konto').click()
  const data = page.getByRole('region', { name: 'Deine Daten' })
  const exportJson = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), data.getByRole('button', { name: 'Alle Daten herunterladen' }).click()])
    return JSON.parse(await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8'))
  }
  const before = await exportJson()
  expect(before.tables.core_weights).toHaveLength(1)

  await data.getByRole('button', { name: 'Alle Daten zurücksetzen' }).click()
  await expect(data.getByText(/Dein Konto, deine E-Mail und dein Passwort bleiben\./)).toBeVisible()
  const final = data.getByRole('button', { name: 'Alle Daten endgültig löschen' })
  await expect(final).toBeDisabled()
  await data.getByLabel('Zum Bestätigen deine E-Mail eingeben').fill('falsch@example.test')
  await expect(final).toBeDisabled()
  // Abbrechen löscht nichts
  await data.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(final).toBeHidden()

  await data.getByRole('button', { name: 'Alle Daten zurücksetzen' }).click()
  await data.getByLabel('Zum Bestätigen deine E-Mail eingeben').fill(email)
  await final.click()

  // weiter angemeldet, Einrichtung von vorn
  await setup(page)
  await expect(page.getByTestId('dashboard-empty')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')

  // nur die Daten der neuen Einrichtung
  await nav(page, 'Konto').click()
  const after = await exportJson()
  expect(after.account.email).toBe(email)
  expect(after.account.id).toBe(before.account.id)
  expect(after.tables.core_weights).toHaveLength(1)
  expect(after.tables.core_weights[0].id).not.toBe(before.tables.core_weights[0].id)
})

test('Modulwahl: Ernährung wählen, Sicherheitsfragen beantworten, im Profil wieder abwählen', async ({ page }) => {
  const email = `e2e-${Date.now()}-m@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByRole('button', { name: 'Verstanden' }).click()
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
  await expect(page.getByText(/Schritt 5 von 8/)).toBeVisible()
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
  // Schritt mit eigener Komponente: Ernährungsform ist Pflicht
  await expect(page.getByRole('heading', { name: 'Tempo und Ernährungsform' })).toBeVisible()
  // Unverträglichkeiten gehören nicht in die Einrichtung, nur auf die Seite Ernährung
  await expect(page.getByRole('group', { name: /Unverträglichkeiten/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bitte eine Ernährungsform wählen.')
  await page.getByRole('button', { name: 'Mischkost' }).click()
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
async function registerWithNutrition(page: Page, opts: { goal?: 'abnehmen' | 'Gewicht halten'; target?: string; diet?: string; bewegung?: boolean; zielStep?: (page: Page) => Promise<void> } = {}) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByRole('button', { name: 'Verstanden' }).click()
  await page.getByLabel('Geburtsjahr').fill('1990')
  await page.getByRole('button', { name: 'männlich' }).click()
  await page.getByLabel('Größe in cm').fill('175')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('80')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: opts.goal ?? 'Gewicht halten' }).click()
  if (opts.target) await page.getByLabel('Zielgewicht in kg (optional)').fill(opts.target)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Ernährung: aus' }).click()
  if (opts.bewegung) await page.getByRole('button', { name: 'Bewegung: aus' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  const questions = page.getByRole('group')
  // Schritte der Module in der Reihenfolge des Registers: Bewegung vor Ernährung
  if (opts.bewegung) {
    await expect(page.getByRole('heading', { name: 'Vor dem Training' })).toBeVisible()
    for (let i = 0; i < 5; i++) await questions.nth(i).getByRole('button', { name: 'Nein' }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('heading', { name: 'Dein Wochenziel' })).toBeVisible()
    await page.getByRole('button', { name: 'Weiter' }).click()
  }
  for (let i = 0; i < 4; i++) await questions.nth(i).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  if (opts.zielStep) await opts.zielStep(page)
  await page.getByRole('button', { name: opts.diet ?? 'Mischkost' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(nav(page, 'Ernährung')).toBeVisible()
}

/** Langes deutsches Datum in n Tagen, wie die App es zeigt („21. Mai 2027“) */
function inDays(n: number): string {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
}

test('Zieldatum aus dem Defizit in der Einrichtung; Dashboard zeigt Ziel, Streak, Training, Budget, Wasser', async ({ page }) => {
  await registerWithNutrition(page, {
    goal: 'abnehmen',
    target: '75',
    bewegung: true,
    zielStep: async (page) => {
      // Vorgabe: 550 kcal am Tag (0,5 kg pro Woche); 5 kg × 7.700 / 550 = 70 Tage
      await expect(page.getByRole('button', { name: /550 kcal am Tag \(0,5 kg pro Woche\)/ })).toHaveAttribute('aria-pressed', 'true')
      const preview = page.getByTestId('goal-preview')
      await expect(preview).toContainText(`Zieldatum: etwa am ${inDays(70)}`)
      // eigenes Defizit: 500 kcal = 77 Tage
      await page.getByLabel(/Eigenes Defizit in kcal am Tag/).fill('500')
      await expect(page.getByRole('button', { name: /550 kcal am Tag/ })).toHaveAttribute('aria-pressed', 'false')
      await expect(preview).toContainText(`Zieldatum: etwa am ${inDays(77)}`)
      await expect(preview).toContainText('Noch 77 Tage für 5 kg.')
      // außerhalb der Grenzen: Fehler statt Weiter
      await page.getByLabel(/Eigenes Defizit in kcal am Tag/).fill('2000')
      await page.getByRole('button', { name: 'Mischkost' }).click()
      await page.getByRole('button', { name: 'Weiter' }).click()
      await expect(page.getByRole('alert')).toHaveText('Bitte ein Defizit zwischen 100 und 1100 kcal als ganze Zahl eintragen.')
      await page.getByLabel(/Eigenes Defizit in kcal am Tag/).fill('500')
    },
  })

  // Dashboard: Ziel ganz oben, dann Streaks, Training, Kalorienbudget, Wasser
  await nav(page, 'Start').click()
  const goal = page.getByRole('region', { name: 'Dein Ziel' })
  await expect(goal.getByTestId('goal-summary')).toHaveText(`0 % deines Ziels erreicht. noch 77 Tage. Ziel etwa am ${inDays(77)}.`)
  const order = await page.locator('main').getByRole('region').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const want = ['Dein Ziel', 'Streaks', 'Training', 'Kalorienbudget', 'Wasser']
  expect(order.filter((n) => want.includes(n ?? ''))).toEqual(want)
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')

  // Gewicht sinkt auf 78 kg: 2 von 5 kg = 40 %; 3 kg × 7.700 / 500 = 46 Tage
  await page.reload()
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')
  await page.getByLabel('Gewicht in kg').fill('78')
  await page.getByRole('button', { name: 'Ändern' }).click()
  await expect(goal.getByTestId('goal-summary')).toHaveText(`40 % deines Ziels erreicht. noch 46 Tage. Ziel etwa am ${inDays(46)}.`)

  // Seite Ernährung: das eigene Defizit steht wieder im Feld
  await nav(page, 'Ernährung').click()
  await expect(page.getByLabel(/Eigenes Defizit in kcal am Tag/)).toHaveValue('500')
})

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
  await expect(details.getByRole('button', { name: 'Eintragen', exact: true })).toBeVisible()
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

  // nichts im Katalog: auf Knopfdruck bei Open Food Facts suchen (über den eigenen Server)
  await page.getByLabel('Lebensmittel suchen').fill('skyr')
  await expect(page.getByText(/^Nichts gefunden/)).toBeVisible()
  await page.getByRole('button', { name: 'Bei Open Food Facts suchen' }).click()
  await expect(results.getByRole('button', { name: /Skyr Natur.*63 kcal/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bei Open Food Facts suchen' })).toHaveCount(0)
  // danach liegt das Produkt im Katalog und kommt mit der normalen Suche
  await page.getByLabel('Lebensmittel suchen').fill('skyr n')
  await expect(results.getByRole('button', { name: /Skyr Natur/ })).toBeVisible()
  await page.getByLabel('Lebensmittel suchen').fill('xyzzy')
  await page.getByRole('button', { name: 'Bei Open Food Facts suchen' }).click()
  await expect(page.getByText('Auch bei Open Food Facts nichts gefunden.')).toBeVisible()

  // unbekannter Barcode: Formular mit vorausgefülltem Code
  await page.getByLabel('Lebensmittel suchen').fill('')
  await page.getByRole('button', { name: 'Barcode scannen' }).click()
  await scan.getByLabel('Code eintippen').fill('4000000000099')
  await scan.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.getByText(/Zum Barcode 4000000000099 gibt es noch keine Daten/)).toBeVisible()
  await expect(form.getByLabel('Barcode (optional)')).toHaveValue('4000000000099')
  await form.getByLabel('Name').fill('Omas Linsensuppe')
  // ohne Werte startet das Formular je Portion: 400 g mit 362 kcal = 90,5 kcal je 100 g
  await form.getByLabel('Portionsgröße in g').fill('400')
  await form.getByLabel('Energie (kcal)').fill('362')
  await expect(form.getByTestId('per100-kcal')).toHaveText('Entspricht 90,5 kcal je 100 g')
  // Umschalten rechnet die eingetragenen Werte mit um
  await form.getByRole('button', { name: '100 g', exact: true }).click()
  await expect(form.getByLabel('Energie (kcal)')).toHaveValue('90,5')
  await expect(form.getByLabel('Portion in g (optional)')).toHaveValue('400')
  await form.getByRole('button', { name: '1 Portion', exact: true }).click()
  await expect(form.getByLabel('Energie (kcal)')).toHaveValue('362')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(mine.getByRole('button', { name: /Omas Linsensuppe.*91 kcal/ })).toBeVisible()

  // bleibt nach dem Neuladen erhalten
  await page.reload()
  await nav(page, 'Ernährung').click()
  await expect(mine.getByRole('button')).toHaveCount(2)
  expect(foreign).toEqual([])
})

test('Selbst gekocht: Zutaten roh, Gewicht nach dem Kochen, Portion eintragen, Topf-Abzeichen, Lob, Koch-Serie', async ({ page }) => {
  await registerWithNutrition(page)
  // zwei eigene Zutaten über die API
  await page.evaluate(async () => {
    const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
    const post = (body: object) =>
      fetch('/api/collections/ernaehrung_foods/records', {
        method: 'POST',
        headers: { Authorization: a.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: a.record.id, source: 'custom', unit: 'g', changed: 1, ...body }),
      })
    await post({ name: 'Testlinsen roh', kcal: 330, protein: 24, carbs: 49, fat: 1.5, veg: 'vegan' })
    await post({ name: 'Testzwiebel', kcal: 28, carbs: 5, protein: 1.2, veg: 'vegan' })
  })
  await page.reload()
  await nav(page, 'Ernährung').click()

  // Mittagessen: Selbst gekocht
  await page.getByRole('button', { name: 'Mittagessen: hinzufügen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Selbst gekocht' }).click()
  const form = page.getByRole('dialog', { name: 'Selbst gekochtes Gericht' })
  await form.getByLabel('Name des Gerichts').fill('Testlinsensuppe')
  await form.getByLabel('Lebensmittel suchen').fill('Testlinsen')
  // Enter im Suchfeld speichert nicht
  await form.getByLabel('Lebensmittel suchen').press('Enter')
  await form.getByRole('button', { name: /Testlinsen roh/ }).click()
  await form.getByLabel('Menge von Testlinsen roh in g').fill('200')
  await form.getByLabel('Lebensmittel suchen').fill('Testzwiebel')
  await form.getByRole('button', { name: /Testzwiebel/ }).click()
  await form.getByLabel('Menge von Testzwiebel in g').fill('100')
  // Trefferliste verschwindet nach dem Übernehmen
  await expect(form.getByRole('list', { name: 'Lebensmittel' })).toHaveCount(0)
  // roh: 300 g, 688 kcal; ohne Endgewicht rechnet die App mit dem Rohgewicht
  await expect(form.getByTestId('recipe-raw')).toHaveText('Roh zusammen 300 g und 688 kcal')
  await expect(form.getByTestId('recipe-per100')).toHaveText('Fertiges Gericht: 229 kcal je 100 g')
  await expect(form.getByText(/Noch nicht gewogen/)).toBeVisible()
  // nach dem Kochen (mit Wasser) 1100 g: 688 / 1100 × 100 = 62,5 kcal je 100 g
  await form.getByLabel('Gewicht nach dem Kochen in g').fill('1100')
  await expect(form.getByTestId('recipe-per100')).toHaveText('Fertiges Gericht: 63 kcal je 100 g')
  await form.getByRole('button', { name: 'Speichern und Portion eintragen' }).click()

  // Portion wiegen: 350 g = 219 kcal, als selbst gekocht markiert
  const entry = page.getByRole('dialog', { name: 'Testlinsensuppe' })
  await expect(entry.getByText('Wieg deine Portion und trag die Gramm ein.')).toBeVisible()
  await expect(entry.getByTestId('homemade')).toBeChecked()
  await entry.getByLabel('Menge in g').fill('350')
  await expect(entry.getByTestId('preview-kcal')).toHaveText('219 kcal')
  await entry.getByRole('button', { name: 'Eintragen', exact: true }).click()

  // Lob mit Koch-Serie, Topf-Abzeichen im Tagesprotokoll
  await expect(page.getByTestId('lob')).toBeVisible()
  await expect(page.getByTestId('lob-streak')).toHaveText('Tag 1 deiner Koch-Serie')
  const lunch = page.getByRole('region', { name: 'Mittagessen', exact: true })
  await expect(lunch.getByRole('button', { name: /Testlinsensuppe.*219 kcal/ })).toBeVisible()
  await expect(lunch.getByLabel('Selbst gekocht')).toBeVisible()
  await page.getByTestId('lob').getByRole('button').click()
  await expect(page.getByTestId('lob')).toHaveCount(0)

  // Gericht steht unter „Meine Gerichte“ und lässt sich mit Zutaten ansehen
  await page.getByRole('button', { name: 'Abendessen: hinzufügen' }).click()
  const add = page.getByRole('dialog')
  await expect(add.getByRole('region', { name: 'Meine Gerichte' }).getByRole('button', { name: /Testlinsensuppe/ })).toBeVisible()
  await add.getByRole('button', { name: 'Schließen' }).first().click()
  await page.getByRole('region', { name: 'Meine Lebensmittel' }).getByRole('button', { name: /Testlinsensuppe/ }).click()
  const details = page.getByRole('dialog', { name: 'Testlinsensuppe' })
  await expect(details.getByRole('region', { name: 'Zutaten (roh)' })).toContainText('Testzwiebel')
  await expect(details).toContainText('nach dem Kochen 1.100 g')

  // Koch-Serie unter Heute (aus der Kennzahl des Servers)
  await page.goto('/')
  await expect(page.getByTestId('streak-ernaehrung-kochen-current')).toHaveText('1 Tag')
  await expect(page.getByTestId('streak-ernaehrung-kochen')).toContainText('Selbst gekocht')
})

test('Tagebuch: Mahlzeiten, Wie gestern, auf heute kopieren, Favorit, Schnelleintrag offline, Kennzahl', async ({ page, context }) => {
  await registerWithNutrition(page)
  await nav(page, 'Ernährung').click()
  const meal = (name: string) => page.getByRole('region', { name, exact: true })
  const add = page.getByRole('dialog')
  const quick = async (mealName: string, name: string, kcal: string) => {
    await page.getByRole('button', { name: `${mealName}: hinzufügen` }).click()
    await add.getByLabel('Bezeichnung (optional)').fill(name)
    await add.getByLabel('Kalorien (kcal)').fill(kcal)
    await add.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
    await expect(add).toHaveCount(0)
  }

  // gestern: zwei Schnelleinträge
  await page.getByRole('button', { name: 'Vorheriger Tag' }).click()
  await quick('Frühstück', 'Müsli', '300')
  await quick('Mittagessen', 'Suppe', '200')
  await expect(page.getByTestId('day-kcal')).toHaveText('500')
  await meal('Frühstück').getByRole('button', { name: 'Auf heute kopieren' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Auf heute kopiert.' })).toBeVisible()

  // heute: Frühstück ist kopiert, Mittagessen „wie gestern“
  await page.getByRole('button', { name: 'Nächster Tag' }).click()
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
  await expect(meal('Frühstück')).toContainText('Müsli')
  await meal('Mittagessen').getByRole('button', { name: 'Mittagessen von gestern übernehmen' }).click()
  await expect(meal('Mittagessen')).toContainText('Suppe')
  await expect(page.getByTestId('day-kcal')).toHaveText('500')

  // Abendessen: eigenes Lebensmittel anlegen und gleich die Menge wählen
  await page.getByRole('button', { name: 'Abendessen: hinzufügen' }).click()
  await add.getByRole('button', { name: 'Eigenes Lebensmittel' }).click()
  const form = page.getByRole('dialog', { name: 'Neues Lebensmittel' })
  await form.getByLabel('Name').fill('Haferflocken')
  await form.getByRole('button', { name: '100 g', exact: true }).click()
  await form.getByLabel('Energie (kcal)').fill('372')
  await form.getByLabel('Eiweiß (g)').fill('13,5')
  await form.getByRole('button', { name: 'Speichern' }).click()
  const entry = page.getByRole('dialog', { name: 'Haferflocken' })
  await entry.getByLabel('Menge in g').fill('50')
  await expect(entry.getByTestId('preview-kcal')).toHaveText('186 kcal')
  await entry.getByRole('button', { name: 'Eintragen', exact: true }).click()
  await expect(meal('Abendessen')).toContainText('186 kcal')
  await expect(page.getByTestId('day-kcal')).toHaveText('686')

  // Snack über die Suche, dabei als Favorit merken
  await page.getByRole('button', { name: 'Snacks: hinzufügen' }).click()
  await add.getByLabel('Lebensmittel suchen').fill('Haferfl')
  await add.getByRole('list', { name: 'Lebensmittel' }).getByRole('button', { name: /Haferflocken/ }).click()
  await entry.getByRole('button', { name: '☆ Als Favorit merken' }).click()
  await expect(entry.getByRole('button', { name: '★ Favorit' })).toBeVisible()
  await entry.getByRole('button', { name: 'Eintragen', exact: true }).click()
  await expect(page.getByTestId('day-kcal')).toHaveText('1.058')
  await page.getByRole('button', { name: 'Snacks: hinzufügen' }).click()
  await expect(add.getByRole('region', { name: 'Favoriten' })).toContainText('Haferflocken')
  await add.getByRole('button', { name: 'Schließen' }).click()

  // Eintrag bearbeiten: Menge ändern
  await meal('Abendessen').getByRole('button', { name: /Haferflocken/ }).click()
  await page.getByRole('dialog', { name: 'Eintrag bearbeiten' }).getByLabel('Menge in g').fill('100')
  await page.getByRole('dialog', { name: 'Eintrag bearbeiten' }).getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByTestId('day-kcal')).toHaveText('1.244')

  // ohne Netz eintragen, danach gleicht die App ab
  await context.setOffline(true)
  await quick('Snacks', 'Apfel', '100')
  await expect(page.getByTestId('day-kcal')).toHaveText('1.344')
  await context.setOffline(false)

  // Kennzahl ernaehrung.kcal je lokalem Tag auf dem Server
  const metrics = () =>
    page.evaluate(async () => {
      const token = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').token
      const r = await fetch('/api/collections/core_metrics/records?filter=' + encodeURIComponent('key="ernaehrung.kcal"'), { headers: { Authorization: token } })
      const pad = (n: number) => String(n).padStart(2, '0')
      const d = new Date()
      const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      return ((await r.json()).items as { date: string; value: number }[]).map((m) => `${m.date === today ? 'heute' : 'gestern'}:${m.value}`).sort()
    })
  await expect.poll(metrics, { timeout: 10_000 }).toEqual(['gestern:500', 'heute:1344'])

  // Kachel unter „Heute“
  await nav(page, 'Start').click()
  await expect(page.getByRole('region', { name: 'Kalorienbudget' })).toContainText(/Getrackt\s*1\.344/)
})

test('Budget: Bedarf aus Profil und Gewicht, Tempo, Wochenschnitt, Filter nach Ernährungsform', async ({ page }) => {
  await registerWithNutrition(page, { goal: 'abnehmen', target: '75', diet: 'Vegetarisch' })
  await nav(page, 'Ernährung').click()
  // Mifflin-St Jeor, männlich, 80 kg, 175 cm; PAL 1,45 (Stufe 2); 0,5 kg pro Woche = 550 kcal weniger
  const years = new Date().getFullYear() - 1990
  const tdee = (10 * 80 + 6.25 * 175 - 5 * years + 5) * 1.45
  const budget = Math.round((tdee - 550) / 10) * 10
  const de = (n: number) => n.toLocaleString('de-DE')
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(budget))
  await expect(page.getByTestId('left-kcal')).toHaveText(de(budget))
  await expect(page.getByRole('progressbar', { name: 'Eiweiß' })).toBeVisible()
  await expect(page.getByText('Diese Woche noch nichts getrackt.')).toBeVisible()

  // Tempo ändern: Budget folgt
  const ziel = page.getByRole('region', { name: 'Tempo und Ernährungsform' })
  await expect(ziel.getByRole('button', { name: /0,5 kg pro Woche/ })).toHaveAttribute('aria-pressed', 'true')
  await ziel.getByRole('button', { name: /0,25 kg pro Woche/ }).click()
  // Unverträglichkeiten stehen auf der Seite und werden mitgespeichert
  const avoid = ziel.getByRole('group', { name: /Unverträglichkeiten/ })
  await avoid.getByRole('button', { name: 'Gluten' }).click()
  await ziel.getByRole('button', { name: 'Speichern' }).click()
  await expect(ziel.getByRole('status')).toHaveText('Gespeichert.')
  await page.reload()
  await nav(page, 'Ernährung').click()
  await expect(avoid.getByRole('button', { name: 'Gluten' })).toHaveAttribute('aria-pressed', 'true')
  await avoid.getByRole('button', { name: 'Gluten' }).click()
  await ziel.getByRole('button', { name: 'Speichern' }).click()
  await expect(ziel.getByRole('status')).toHaveText('Gespeichert.')
  const slower = Math.round((tdee - 275) / 10) * 10
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(slower))

  // Schnelleintrag: übrig und Wochenschnitt
  await page.getByRole('button', { name: 'Mittagessen: hinzufügen' }).click()
  const add = page.getByRole('dialog')
  await add.getByLabel('Kalorien (kcal)').fill('500')
  await add.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
  await expect(page.getByTestId('left-kcal')).toHaveText(de(slower - 500))
  await expect(page.getByTestId('week-status')).toContainText('Schnitt 500 kcal an 1 getracktem Tag')

  // vegetarisch: ein Lebensmittel mit Fleisch wird in der Suche ausgeblendet
  await page.getByRole('button', { name: 'Eigenes Lebensmittel' }).click()
  const form = page.getByRole('dialog', { name: 'Neues Lebensmittel' })
  await form.getByLabel('Name').fill('Testsalami')
  await form.getByRole('button', { name: '100 g', exact: true }).click()
  await form.getByLabel('Energie (kcal)').fill('400')
  await form.getByRole('button', { name: 'Mit Fleisch oder Fisch' }).click()
  await form.getByRole('button', { name: 'Speichern' }).click()
  await page.getByLabel('Lebensmittel suchen').fill('Testsalami')
  const toggle = page.getByLabel('Nur passende zeigen (1 ausgeblendet)')
  await expect(toggle).toBeChecked()
  await expect(page.getByRole('list', { name: 'Lebensmittel' })).toHaveCount(0)
  await toggle.uncheck()
  await expect(page.getByRole('list', { name: 'Lebensmittel' })).toContainText('Passt nicht zu deinen Angaben: nicht vegetarisch')

  // Kachel unter „Heute“
  await nav(page, 'Start').click()
  await expect(page.getByRole('region', { name: 'Kalorienbudget' })).toContainText(`${de(slower - 500)} kcal übrig`)

  // Plan-Check: Plan seit drei Wochen, Gewicht gleich geblieben statt 0,25 kg pro Woche weniger
  await page.evaluate(async () => {
    const auth = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = (offset: number) => {
      const d = new Date()
      d.setDate(d.getDate() + offset)
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    }
    const send = (method: string, path: string, body: unknown) =>
      fetch(path, { method, headers: { Authorization: auth.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    for (const offset of [-21, -14, -7]) await send('POST', '/api/collections/core_weights/records', { user: auth.record.id, date: day(offset), weight_kg: 80, changed: 1 })
    await send('PATCH', `/api/collections/ernaehrung_settings/records/${auth.record.id}`, { plan_start: day(-21), changed: Date.now() })
  })
  await page.reload()
  await nav(page, 'Ernährung').click()
  const check = page.getByRole('region', { name: /Plan-Check nach 3 Wochen/ })
  await expect(check).toContainText('Du hast im Schnitt 0 kg pro Woche abgenommen. Geplant waren 0,25 kg.')
  await expect(check.getByTestId('plan-suggestion')).toHaveText(`Vorschlag: ${de(slower - 200)} kcal statt ${de(slower)} (−200).`)
  await check.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(check).toHaveCount(0)
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(slower - 200))
  await expect(page.getByText('Ziel aus dem Plan-Check')).toBeVisible()
})

test('Wasser und Fasten: Ziel nach EFSA, Kachel, Kennzahl, Timer', async ({ page }) => {
  await registerWithNutrition(page)
  // männlich: 2,5 l × 80 % = 2.000 ml aus Getränken
  const kachel = page.getByRole('region', { name: 'Wasser', exact: true })
  await expect(kachel).toContainText('von 2.000 ml')
  await kachel.getByRole('button', { name: '250 ml trinken' }).click()
  await expect(kachel.getByTestId('water-ml')).toHaveText('250')

  await nav(page, 'Ernährung').click()
  const card = page.getByRole('region', { name: 'Wasser', exact: true })
  await card.getByLabel('Andere Menge in ml').fill('400')
  await card.getByRole('button', { name: 'Eintragen', exact: true }).click()
  await expect(card.getByTestId('water-ml')).toHaveText('650')
  await card.getByRole('button', { name: /^250 ml von .* löschen$/ }).click()
  await expect(card.getByTestId('water-ml')).toHaveText('400')
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const token = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').token
        const r = await fetch('/api/collections/core_metrics/records?filter=' + encodeURIComponent('key="ernaehrung.wasser_ml"'), { headers: { Authorization: token } })
        return (await r.json()).items.map((m: { value: number }) => m.value)
      }),
    )
    .toEqual([400])

  // Fasten ist aus, bis es eingeschaltet wird
  await expect(page.getByRole('region', { name: 'Fasten', exact: true })).toHaveCount(0)
  await page.getByLabel('Fasten-Timer zeigen').check()
  const fast = page.getByRole('region', { name: 'Fasten', exact: true })
  await expect(fast).toContainText('beschleunigt das Abnehmen nicht')
  await expect(fast.getByRole('button', { name: '16:8' })).toHaveAttribute('aria-pressed', 'true')
  await fast.getByRole('button', { name: '14:10' }).click()
  await expect(fast.getByRole('button', { name: '14:10' })).toHaveAttribute('aria-pressed', 'true')
  await fast.getByRole('button', { name: 'Fasten starten' }).click()
  await expect(fast.getByTestId('fast-status')).toHaveText('0:00 h von 14 h')
  await page.reload()
  await nav(page, 'Ernährung').click()
  await expect(page.getByTestId('fast-status')).toHaveText('0:00 h von 14 h')
  await page.getByRole('button', { name: 'Fasten beenden' }).click()
  await expect(page.getByRole('region', { name: 'Fasten', exact: true })).toContainText('Zuletzt')

  // Wasser ausschalten: Karte weg, Kachel zeigt Hinweis
  await page.getByLabel('Wasser tracken').uncheck()
  await expect(page.getByRole('region', { name: 'Wasser', exact: true })).toHaveCount(0)
  await nav(page, 'Start').click()
  await expect(page.getByText('Wasser ist ausgeschaltet.')).toBeVisible()
})

test('Bewegung: Sicherheitsfragen, Wochenziel, Kachel, Einstellungen', async ({ page }) => {
  const email = `e2e-${Date.now()}-b@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByRole('button', { name: 'Verstanden' }).click()
  await page.getByLabel('Geburtsjahr').fill('1985')
  await page.getByRole('button', { name: 'weiblich' }).click()
  await page.getByLabel('Größe in cm').fill('170')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('68')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Gewicht halten' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()

  await page.getByRole('button', { name: 'Bewegung: aus' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('heading', { name: 'Vor dem Training' })).toBeVisible()
  const questions = page.getByRole('group')
  await expect(questions).toHaveCount(5)
  for (let i = 0; i < 5; i++) await questions.nth(i).getByRole('button', { name: 'Nein' }).click()
  // „Ja“ zeigt nur einen Hinweis, keine Sperre
  await questions.nth(1).getByRole('button', { name: 'Ja' }).click()
  await expect(page.getByRole('note')).toContainText('ärztlich abklären')
  await page.getByRole('button', { name: 'Weiter' }).click()

  await expect(page.getByRole('heading', { name: 'Dein Wochenziel' })).toBeVisible()
  await expect(page.getByRole('button', { name: '3 Trainings (Vorschlag)' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '4 Trainings' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()

  await expect(nav(page, 'Bewegung')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Training' })).toContainText('0 von 4 Trainings diese Woche')

  await nav(page, 'Bewegung').click()
  const ziel = page.getByRole('region', { name: 'Wochenziel' })
  await expect(ziel.getByRole('button', { name: '4 Trainings' })).toHaveAttribute('aria-pressed', 'true')
  await ziel.getByRole('button', { name: '2 Trainings' }).click()
  await ziel.getByRole('button', { name: 'Speichern' }).click()
  await expect(ziel.getByRole('status')).toHaveText('Gespeichert.')
  const beep = page.getByLabel('Ton beim Anfeuern in der Stoppuhr')
  await expect(beep).toBeChecked()
  await beep.uncheck()
  // erst neu laden, wenn der Server den Stand hat
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
        const items = (await (await fetch('/api/collections/bewegung_settings/records', { headers: { Authorization: a.token } })).json()).items
        return items.map((s: { weekly_goal: number; beep_off: boolean }) => [s.weekly_goal, s.beep_off])
      }),
    )
    .toEqual([[2, true]])

  await page.reload()
  await nav(page, 'Bewegung').click()
  await expect(page.getByRole('region', { name: 'Wochenziel' }).getByRole('button', { name: '2 Trainings' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Ton beim Anfeuern in der Stoppuhr')).not.toBeChecked()
  await nav(page, 'Start').click()
  await expect(page.getByRole('region', { name: 'Training' })).toContainText('0 von 2 Trainings diese Woche')
})

test('Training im Budget: Anteil des Verbrauchs aus Bewegung, einstellbar, 0 % schaltet aus', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  // Verbrauch von heute, wie ihn später das Modul Bewegung schreibt
  await page.evaluate(async () => {
    const auth = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    await fetch('/api/collections/core_metrics/records', {
      method: 'POST',
      headers: { Authorization: auth.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: auth.record.id, date, key: 'bewegung.verbrauch_kcal', value: 300, unit: 'kcal', source_module: 'bewegung', changed: 1 }),
    })
  })
  await nav(page, 'Ernährung').click()
  const de = (n: number) => n.toLocaleString('de-DE')
  // Gewicht halten, männlich, 80 kg, 175 cm, PAL 1,45
  const years = new Date().getFullYear() - 1990
  const base = Math.round(((10 * 80 + 6.25 * 175 - 5 * years + 5) * 1.45) / 10) * 10
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(base + 150))
  await expect(page.getByTestId('budget-exercise')).toHaveText('Davon 150 kcal durch Training (50 % von 300 kcal geschätztem Verbrauch).')

  const card = page.getByRole('region', { name: 'Training im Budget' })
  await expect(card.getByRole('button', { name: '50 % (Standard)' })).toHaveAttribute('aria-pressed', 'true')
  await card.getByRole('button', { name: '100 %' }).click()
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(base + 300))
  await card.getByRole('button', { name: 'nichts' }).click()
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(base))
  await expect(page.getByTestId('budget-exercise')).toHaveCount(0)

  // Bewegung abwählen: Budget ohne Training, Einstellung verschwindet
  await card.getByRole('button', { name: '50 % (Standard)' }).click()
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(base + 150))
  await nav(page, 'Konto').click()
  await page.getByRole('region', { name: 'Meine Module' }).getByRole('button', { name: 'Bewegung: an' }).click()
  await nav(page, 'Ernährung').click()
  await expect(page.getByTestId('budget-kcal')).toHaveText(de(base))
  await expect(page.getByRole('region', { name: 'Training im Budget' })).toHaveCount(0)
})

test('Übungskatalog: suchen, eigene Übung mit Compendium-Aktivität anlegen und ändern', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  await nav(page, 'Bewegung').click()
  const card = page.getByRole('region', { name: 'Übungen' })
  await expect(card.getByTestId('met-citation')).toContainText('10.1016/j.jshs.2023.10.010')
  const list = card.getByRole('list', { name: 'Übungen' })
  await card.getByLabel('Übung suchen').fill('ergometer')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Fahrradergometer')
  await expect(list).toContainText('leicht: 4,0 MET · mittel: 6,0 MET · intensiv: 8,0 MET')

  // eigene Übung: Name aus der Suche, ohne Stufe geht es nicht
  await card.getByLabel('Übung suchen').fill('Treppenläufe')
  await expect(card.getByText('Nichts gefunden.')).toBeVisible()
  await card.getByRole('button', { name: 'Eigene Übung' }).click()
  const form = page.getByRole('dialog', { name: 'Eigene Übung anlegen' })
  await expect(form.getByLabel('Name')).toHaveValue('Treppenläufe')
  await form.getByRole('button', { name: 'Dauer' }).click()
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form.getByRole('alert')).toHaveText('Bitte für mindestens eine Stufe eine Aktivität wählen.')
  await form.getByLabel('Stufe mittel').selectOption('17131')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form).toHaveCount(0)
  await expect(list).toContainText('Treppenläufe')
  await expect(list).toContainText('eigene')
  await expect(list).toContainText('Dauer · mittel: 6,8 MET')

  // bearbeiten und nach dem Neuladen noch da
  await list.getByRole('button', { name: /Treppenläufe/ }).click()
  const edit = page.getByRole('dialog', { name: 'Eigene Übung bearbeiten' })
  await edit.getByLabel('Stufe leicht').selectOption('17133')
  await edit.getByRole('button', { name: 'Speichern' }).click()
  await expect(list).toContainText('leicht: 4,5 MET · mittel: 6,8 MET')
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
        const items = (await (await fetch('/api/collections/bewegung_exercises/records', { headers: { Authorization: a.token } })).json()).items
        return items.map((x: { levels: Record<string, string> }) => x.levels)
      }),
    )
    .toEqual([{ light: '17133', moderate: '17131' }])
  await page.reload()
  await nav(page, 'Bewegung').click()
  await page.getByLabel('Übung suchen').fill('treppe')
  await expect(page.getByRole('list', { name: 'Übungen' }).getByRole('listitem')).toHaveCount(2)
})

test('Training frei erfassen: eintragen, ändern, offline, Kennzahlen für Ernährung, löschen', async ({ page, context }) => {
  await registerWithNutrition(page, { bewegung: true })
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active && !!navigator.serviceWorker.controller)
  const metrics = () =>
    page.evaluate(async () => {
      const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
      const items = (await (await fetch('/api/collections/core_metrics/records?perPage=200', { headers: { Authorization: a.token } })).json()).items
      return Object.fromEntries(
        items.filter((m: { key: string }) => m.key.startsWith('bewegung.') && m.key !== 'bewegung.wochenziel').map((m: { key: string; value: number }) => [m.key, m.value]),
      )
    })

  await nav(page, 'Bewegung').click()
  const card = page.getByRole('region', { name: 'Training', exact: true })
  await expect(card).toContainText('An diesem Tag ist kein Training eingetragen.')
  await expect(card.getByTestId('training-week')).toHaveText('Diese Woche: 0 von 3 Trainings')

  // Ergometer mittel (6,0 MET), 80 kg, 30 min: (6 − 1) × 80 × 0,5 = 200 kcal
  await card.getByRole('button', { name: 'Training eintragen' }).click()
  const form = page.getByRole('dialog', { name: 'Training eintragen' })
  await form.getByLabel('Übung suchen').fill('ergometer')
  await form.getByRole('button', { name: /Fahrradergometer/ }).click()
  await expect(form.getByRole('button', { name: 'mittel' })).toHaveAttribute('aria-pressed', 'true')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form.getByRole('alert')).toHaveText('Bitte die Dauer in ganzen Minuten eingeben (1 bis 1440).')
  await form.getByLabel('Dauer in Minuten').fill('30')
  await expect(form.getByTestId('entry-estimate')).toHaveText('Geschätzter Verbrauch: etwa 200 kcal')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form).toHaveCount(0)
  const list = card.getByRole('list', { name: 'Training' })
  await expect(list).toContainText('Fahrradergometer')
  await expect(list).toContainText('mittel · 30 min')
  await expect(card.getByTestId('training-total')).toHaveText('30 min · etwa 200 kcal')
  await expect(card.getByTestId('training-week')).toHaveText('Diese Woche: 1 von 3 Trainings')
  await expect(card.getByTestId('drink-hint')).toBeVisible()

  // ändern: 45 min intensiv (8,0 MET): 7 × 80 × 0,75 = 420 kcal
  await list.getByRole('button', { name: /Fahrradergometer/ }).click()
  const edit = page.getByRole('dialog', { name: 'Training bearbeiten' })
  await edit.getByRole('button', { name: 'intensiv' }).click()
  await edit.getByLabel('Dauer in Minuten').fill('45')
  await edit.getByRole('button', { name: 'Speichern' }).click()
  await expect(card.getByTestId('training-total')).toHaveText('45 min · etwa 420 kcal')
  await expect.poll(metrics).toEqual({ 'bewegung.minuten': 45, 'bewegung.verbrauch_kcal': 420 })

  // offline: Kniebeugen 3 × 15, 10 min mittel (3,8 MET): 2,8 × 80 / 6 = 37 kcal
  await context.setOffline(true)
  await card.getByRole('button', { name: 'Training eintragen' }).click()
  await form.getByLabel('Übung suchen').fill('kniebeugen')
  await form.getByRole('button', { name: /Kniebeugen/ }).click()
  await form.getByLabel('Sätze').fill('3')
  await form.getByLabel('Wiederholungen je Satz').fill('15')
  await form.getByLabel('Dauer in Minuten').fill('10')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(list).toContainText('mittel · 3 × 15 · 10 min')
  await expect(card.getByTestId('training-total')).toHaveText('55 min · etwa 457 kcal')
  // mehrere Einträge am selben Tag zählen als ein Training
  await expect(card.getByTestId('training-week')).toHaveText('Diese Woche: 1 von 3 Trainings')
  await expect(page.getByTestId('sync-status')).toHaveText(/Offline|wartend/)
  await context.setOffline(false)
  await page.getByTestId('sync-status').click()
  await expect(page.getByTestId('sync-status')).toHaveText('Synchron')
  await expect.poll(metrics).toEqual({ 'bewegung.minuten': 55, 'bewegung.verbrauch_kcal': 457 })

  // Kachel unter „Heute“ und Budget von Ernährung (50 % von 457, auf 10 gerundet)
  await nav(page, 'Start').click()
  const tile = page.getByRole('region', { name: 'Training', exact: true })
  await expect(tile.getByTestId('tile-week')).toHaveText('1 von 3 Trainings diese Woche')
  await expect(tile.getByTestId('tile-today')).toHaveText('Heute 55 min')
  await nav(page, 'Ernährung').click()
  await expect(page.getByTestId('budget-exercise')).toContainText('von 457 kcal geschätztem Verbrauch')

  // löschen: Kennzahlen verschwinden mit dem letzten Eintrag
  await nav(page, 'Bewegung').click()
  for (const name of [/Fahrradergometer/, /Kniebeugen/]) {
    page.once('dialog', (d) => d.accept())
    await list.getByRole('button', { name }).click()
    await page.getByRole('dialog', { name: 'Training bearbeiten' }).getByRole('button', { name: 'Löschen' }).click()
  }
  await expect(card).toContainText('An diesem Tag ist kein Training eingetragen.')
  await expect.poll(metrics).toEqual({})
})

test('Vorlage: ein Tipp füllt das Formular vor, alles bleibt änderbar', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  await nav(page, 'Bewegung').click()
  const card = page.getByRole('region', { name: 'Training', exact: true })
  await card.getByRole('group', { name: 'Schnell eintragen' }).getByRole('button', { name: 'Rudergerät 20 min' }).click()
  const form = page.getByRole('dialog', { name: 'Training eintragen' })
  await expect(form.getByTestId('entry-exercise')).toHaveText('Rudergerät')
  await expect(form.getByRole('button', { name: 'mittel' })).toHaveAttribute('aria-pressed', 'true')
  await expect(form.getByLabel('Dauer in Minuten')).toHaveValue('20')
  await form.getByLabel('Dauer in Minuten').fill('25')
  await form.getByLabel('Strecke in km (optional)').fill('5,2'.replace(',', '.'))
  await form.getByLabel('Mittlere Leistung in Watt (optional)').fill('120')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(form).toHaveCount(0)
  await expect(card.getByRole('list', { name: 'Training' })).toContainText('mittel · 25 min · 5,2 km · 120 W')
  // ungültige Watt
  await card.getByRole('list', { name: 'Training' }).getByRole('button', { name: /Rudergerät/ }).click()
  const edit = page.getByRole('dialog', { name: 'Training bearbeiten' })
  await expect(edit.getByLabel('Strecke in km (optional)')).toHaveValue('5.2')
  await edit.getByLabel('Mittlere Leistung in Watt (optional)').fill('2500')
  await edit.getByRole('button', { name: 'Speichern' }).click()
  await expect(edit.getByRole('alert')).toHaveText('Bitte Strecke (0 bis 1000 km) und Watt (0 bis 2000) prüfen, oder die Felder leer lassen.')
})

test('Live-Stoppuhr: Warm-up, offen, Ringe, Anfeuern alle 5 min verschwindet nach 7 s, Pause übersteht Neuladen, Eintrag mit Strecke und Watt', async ({ page }) => {
  await page.clock.install()
  await registerWithNutrition(page, { bewegung: true })
  await nav(page, 'Bewegung').click()
  await expect(page.getByRole('region', { name: 'Abläufe' })).toHaveCount(0)
  const card = page.getByRole('region', { name: 'Live mitstoppen' })
  await card.getByRole('button', { name: 'Rudergerät' }).click()
  const live = page.getByRole('dialog', { name: 'Live: Rudergerät' })
  // 10 s Warm-up: Countdown, die Uhr zählt noch nicht
  await expect(live.getByTestId('warmup')).toContainText('Mach dich bereit')
  await expect(live.getByTestId('warmup-count')).toHaveText('10')
  await page.clock.fastForward(7000)
  await expect(live.getByTestId('warmup-count')).toHaveText('3')
  await page.clock.fastForward(3100)
  await expect(live.getByTestId('warmup')).toHaveCount(0)
  await expect(live.getByTestId('live-time')).toHaveText(/^0:0[01]$/)
  await expect(live.getByTestId('live-rings')).toHaveText('0 von 6 Ringen voll · Nächster Ring voll bei 5 min')

  // nach 5 min: erster Ring voll, Anfeuern, nach 7 s von selbst weg
  await page.clock.fastForward(5 * 60_000 + 1000)
  const cheer = live.getByTestId('cheer')
  await expect(cheer).toBeVisible()
  await expect(cheer).toContainText('Etappe erreicht')
  await expect(cheer).toContainText('5 Minuten!')
  const first = await cheer.getByTestId('cheer-text').textContent()
  await expect(live.getByTestId('live-rings')).toHaveText('1 von 6 Ringen voll · Nächster Ring voll bei 10 min')
  await page.clock.fastForward(7500)
  await expect(cheer).toHaveCount(0)

  // nach 10 min ein anderer Spruch
  await page.clock.fastForward(5 * 60_000)
  await expect(cheer).toContainText('10 Minuten!')
  expect(await cheer.getByTestId('cheer-text').textContent()).not.toBe(first)
  await cheer.getByRole('button', { name: 'Weiter geht’s' }).click()
  await expect(cheer).toHaveCount(0)

  // Fenster zu: die Uhr läuft weiter und lässt sich wieder öffnen
  await live.getByRole('button', { name: 'Schließen' }).click()
  await expect(live).toHaveCount(0)
  await expect(card.getByTestId('live-running')).toContainText('Rudergerät läuft')
  await card.getByTestId('live-running').click()

  // anhalten: Zeit steht, auch nach dem Neuladen, kein Anfeuern wird wiederholt
  await live.getByRole('button', { name: 'Pause', exact: true }).click()
  await expect(live.getByRole('status').filter({ hasText: 'Angehalten' })).toBeVisible()
  await page.clock.fastForward(30 * 60_000)
  await page.reload()
  await nav(page, 'Bewegung').click()
  await expect(live.getByTestId('live-time')).toHaveText(/^10:0\d$/)
  await expect(live.getByTestId('cheer')).toHaveCount(0)
  await live.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.clock.fastForward(10 * 60_000)
  await expect(live.getByTestId('live-rings')).toHaveText('3 von 6 Ringen voll · Nächster Ring voll bei 25 min')

  // Stopp: Minuten, Stufe, Strecke und Watt, Eintrag im Protokoll
  await live.getByRole('button', { name: 'Stopp' }).click()
  await expect(live.getByRole('heading', { name: 'Geschafft!' })).toBeVisible()
  await expect(live.getByLabel('Dauer in Minuten')).toHaveValue('20')
  await live.getByRole('button', { name: 'intensiv' }).click()
  await live.getByLabel('Strecke in km (optional)').fill('4.5')
  await live.getByLabel('Mittlere Leistung in Watt (optional)').fill('160')
  await live.getByRole('button', { name: 'Eintragen', exact: true }).click()
  await expect(live).toHaveCount(0)
  const day = page.getByRole('region', { name: 'Training', exact: true })
  await expect(day.getByRole('list', { name: 'Training' })).toContainText('Rudergerät')
  await expect(day.getByRole('list', { name: 'Training' })).toContainText('intensiv · 20 min · 4,5 km · 160 W')
  await expect(day.getByTestId('training-week')).toHaveText('Diese Woche: 1 von 3 Trainings')

  // nach dem Neuladen keine Uhr mehr
  await page.reload()
  await nav(page, 'Bewegung').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Live mitstoppen' }).getByTestId('live-running')).toHaveCount(0)
})

test('Streaks aus Kennzahlen, Urlaub pausiert sie', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = (offset: number) => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() + offset)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  // Montag dieser Woche
  const dow = (new Date().getDay() + 6) % 7
  const metric = (date: string, key: string, value: number, unit: string) =>
    page.evaluate(
      async ([date, key, value, unit]) => {
        const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
        const r = await fetch('/api/collections/core_metrics/records', {
          method: 'POST',
          headers: { Authorization: a.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: a.record.id, date, key, value, unit, source_module: String(key).split('.')[0] }),
        })
        if (!r.ok && r.status !== 400) throw new Error(await r.text())
      },
      [date, key, value, unit] as const,
    )
  // Ernährung: getrackt vor 1, 2 und 4 Tagen; vor 3 Tagen nicht
  for (const o of [-1, -2, -4]) await metric(day(o), 'ernaehrung.kcal', 1800, 'kcal')
  // Bewegung: Ziel 3 seit drei Wochen, Woche −2 erreicht, Woche −1 mit einem Training zu wenig (Joker)
  await metric(day(-dow - 21), 'bewegung.wochenziel', 3, 'Trainings')
  for (const o of [0, 1, 2]) await metric(day(-dow - 14 + o), 'bewegung.minuten', 30, 'min')
  for (const o of [0, 2]) await metric(day(-dow - 7 + o), 'bewegung.minuten', 30, 'min')

  await page.reload()
  const card = page.getByRole('region', { name: 'Streaks' })
  await expect(card.getByTestId('streak-ernaehrung-current')).toHaveText('2 Tage')
  await expect(card.getByTestId('streak-ernaehrung')).toContainText('Kalorien getrackt')
  await expect(card.getByTestId('streak-bewegung-current')).toHaveText('2 Wochen')
  await expect(card.getByTestId('streak-bewegung')).toContainText('Joker genutzt')

  // Urlaub vor 3 Tagen überbrückt die Lücke
  await nav(page, 'Konto').click()
  const vac = page.getByRole('region', { name: 'Urlaub' })
  await vac.getByLabel('Von').fill(day(-3))
  await vac.getByLabel('Bis').fill(day(-3))
  await vac.getByRole('button', { name: 'Urlaub eintragen' }).click()
  await expect(vac.getByRole('list', { name: 'Urlaub' }).getByRole('listitem')).toHaveCount(1)
  // Ende vor Beginn wird abgelehnt
  await vac.getByLabel('Von').fill(day(2))
  await vac.getByLabel('Bis').fill(day(1))
  await vac.getByRole('button', { name: 'Urlaub eintragen' }).click()
  await expect(vac.getByRole('alert')).toContainText('Das Ende darf nicht vor dem Beginn liegen')
  await nav(page, 'Start').click()
  await expect(card.getByTestId('streak-ernaehrung-current')).toHaveText('3 Tage')
  await expect(card.getByTestId('streak-vacation')).toHaveCount(0)

  // Urlaub ab heute: Hinweis; nach dem Löschen weg
  await nav(page, 'Konto').click()
  await vac.getByLabel('Von').fill(day(0))
  await vac.getByLabel('Bis').fill(day(3))
  await vac.getByRole('button', { name: 'Urlaub eintragen' }).click()
  await nav(page, 'Start').click()
  await expect(card.getByTestId('streak-vacation')).toHaveText('Urlaub: Streaks pausieren.')

  // Modul abwählen: Streak verschwindet
  await nav(page, 'Konto').click()
  await page.getByRole('region', { name: 'Meine Module' }).getByRole('button', { name: 'Bewegung: an' }).click()
  await nav(page, 'Start').click()
  await expect(card.getByTestId('streak-bewegung')).toHaveCount(0)
  await expect(card.getByTestId('streak-ernaehrung')).toBeVisible()
})

test('Wochenbericht unter Heute und Kalender mit Tagesdetails', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = (offset: number) => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() + offset)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  const short = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(y, m - 1, d, 12).getDay()]
    return `${wd}, ${pad(d)}.${pad(m)}.`
  }
  const dow = (new Date().getDay() + 6) % 7
  const mon = -dow - 7 // Montag der Vorwoche
  const metric = (date: string, key: string, value: number, unit: string) =>
    page.evaluate(
      async ([date, key, value, unit]) => {
        const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
        const r = await fetch('/api/collections/core_metrics/records', {
          method: 'POST',
          headers: { Authorization: a.token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: a.record.id, date, key, value, unit, source_module: String(key).split('.')[0] }),
        })
        if (!r.ok) throw new Error(await r.text())
      },
      [date, key, value, unit] as const,
    )
  await metric(day(mon - 7), 'core.gewicht_kg', 82, 'kg')
  await metric(day(mon), 'core.gewicht_kg', 81, 'kg')
  await metric(day(mon + 2), 'core.gewicht_kg', 80.6, 'kg')
  await metric(day(mon), 'ernaehrung.kcal', 1800, 'kcal')
  await metric(day(mon + 1), 'ernaehrung.kcal', 2200, 'kcal')
  await metric(day(mon + 1), 'bewegung.minuten', 30, 'min')
  await metric(day(mon + 3), 'bewegung.minuten', 45, 'min')
  await metric(day(mon - 14), 'bewegung.wochenziel', 3, 'Trainings')

  await page.reload()
  const report = page.getByRole('region', { name: 'Wochenbericht' })
  await expect(report.getByTestId('report-week')).toHaveText(`Woche ${short(day(mon))} bis ${short(day(mon + 6))}`)
  await expect(report.getByTestId('report-weight')).toContainText('80,8 kg')
  await expect(report.getByTestId('report-weight')).toContainText('-1,2 kg zur Vorwoche')
  await expect(report).toContainText('Getrackte Tage')
  await expect(report).toContainText('2.000 kcal')
  await expect(report).toContainText('2 von 3')
  await expect(report).toContainText('75 min')
  await report.getByRole('button', { name: 'Gelesen' }).click()
  await expect(report).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Wochenbericht' })).toHaveCount(0)

  // Kalender: Markierungen, Tagesdetails, Bericht der Woche, Sprung ins Modul
  await nav(page, 'Kalender').click()
  if (day(mon + 1).slice(0, 7) !== day(0).slice(0, 7)) await page.getByRole('button', { name: 'Monat davor' }).click()
  const cell = page.getByTestId(`day-${day(mon + 1)}`)
  await expect(cell.locator('i')).toHaveCount(2)
  await cell.click()
  const details = page.getByTestId('calendar-day')
  await expect(details).toContainText('Gegessen')
  await expect(details).toContainText('2.200 kcal')
  await expect(details).toContainText('Trainingszeit')
  await expect(page.getByRole('region', { name: 'Wochenbericht' })).toContainText('2 von 3')
  await details.getByRole('button', { name: 'Ernährung an diesem Tag öffnen' }).click()
  await expect(page.getByRole('heading', { name: short(day(mon + 1)) })).toBeVisible()
})

/**
 * Headless-Chromium hat keinen Push-Dienst und meldet Mitteilungen je nach Build als blockiert:
 * Erlaubnis und Abo im Browser nachbilden, die Adresse zeigt auf den Test-Push-Dienst.
 */
async function stubPush(page: Page, endpoint: string) {
  await page.addInitScript((endpoint) => {
    let perm: NotificationPermission = 'default'
    Object.defineProperty(Notification, 'permission', { get: () => perm, configurable: true })
    Notification.requestPermission = async () => (perm = 'granted')
    let sub: unknown = null
    PushManager.prototype.getSubscription = async () => sub as PushSubscription | null
    PushManager.prototype.subscribe = async (opts?: PushSubscriptionOptionsInit) => {
      sub = { endpoint, options: opts, unsubscribe: async () => ((sub = null), true) }
      return sub as PushSubscription
    }
  }, endpoint)
}

test.describe('Erinnerungen', () => {
  test.use({ timezoneId: 'Europe/Berlin' })

  test('einschalten, Uhrzeit ändern, Versand mit künstlicher Uhr, Abmelden entfernt das Abo', async ({ page, request, baseURL }) => {
    const pushOrigin = baseURL!.replace(/:(\d+)$/, (_, p) => `:${Number(p) + 1}`)
    const endpoint = `${pushOrigin}/push/${Date.now()}`
    await stubPush(page, endpoint)
    await registerWithNutrition(page, { bewegung: true })

    await nav(page, 'Konto').click()
    const card = page.getByRole('region', { name: 'Erinnerungen' })
    await expect(card.getByRole('switch')).toHaveCount(3)
    for (const s of await card.getByRole('switch').all()) await expect(s).not.toBeChecked()
    await card.getByTestId('reminder-ernaehrung.tracken').check()
    await expect(card.getByTestId('reminders-device')).toBeVisible()
    await expect(card.getByTestId('reminder-time-ernaehrung.tracken')).toHaveValue('19:00')
    await card.getByTestId('reminder-time-ernaehrung.tracken').fill('07:30')
    await card.getByTestId('reminder-time-ernaehrung.tracken').dispatchEvent('change')

    const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
      data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
    })).json()
    const headers = { Authorization: su.token }
    const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').record.id)
    await expect
      .poll(async () => (await (await request.get(`/api/collections/core_reminders/records/${userId}`, { headers })).json()).items)
      .toEqual({ 'ernaehrung.tracken': { on: true, time: '07:30' } })
    const saved = await (await request.get(`/api/collections/core_reminders/records/${userId}`, { headers })).json()
    expect(saved.tz).toBe('Europe/Berlin')

    // künstliche Uhr: morgen 07:30 in Berlin, dort ist noch nichts getrackt
    const at = await page.evaluate(() => {
      const d = new Date()
      d.setDate(d.getDate() + 1)
      d.setHours(7, 30, 0, 0)
      return d.toISOString().replace('T', ' ')
    })
    const run = await (await request.post('/api/core/push/run', { headers, data: { now: at } })).json()
    expect(run).toMatchObject({ reminders: 1, pushes: 1 })
    const received = await (await request.get(`${pushOrigin}/__received`)).json()
    expect(received.filter((r: { path: string }) => endpoint.endsWith(r.path))).toHaveLength(1)
    // so holt der Service Worker den Text ab
    const inbox = await (await request.post('/api/core/push/inbox', { data: { endpoint } })).json()
    expect(inbox.messages).toEqual([{ title: 'Kalorien tracken', body: 'Heute ist noch nichts getrackt. Magst du dein Essen eintragen?', module: 'ernaehrung' }])

    // ausschalten
    await card.getByTestId('reminder-ernaehrung.tracken').uncheck()
    await expect
      .poll(async () => (await (await request.get(`/api/collections/core_reminders/records/${userId}`, { headers })).json()).items['ernaehrung.tracken'].on)
      .toBe(false)

    // Abmelden entfernt das Abo dieses Geräts
    const subs = async () => (await (await request.get(`/api/collections/core_push/records?filter=${encodeURIComponent(`user = "${userId}"`)}`, { headers })).json()).items.length
    expect(await subs()).toBe(1)
    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect.poll(subs).toBe(0)
  })

  test('ohne Push im Browser: Hinweis, Schalter gesperrt', async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as unknown as Record<string, unknown>).PushManager
    })
    await registerWithNutrition(page)
    await nav(page, 'Konto').click()
    const card = page.getByRole('region', { name: 'Erinnerungen' })
    await expect(card.getByTestId('reminders-unsupported')).toContainText('iOS 16.4')
    await expect(card.getByRole('switch')).toHaveCount(2)
    await expect(card.getByRole('switch').first()).toBeDisabled()
  })
})

test('Haftungshinweis: ältere Konten bestätigen einmal; Datenschutzseite mit Betreiber', async ({ page, request }) => {
  await register(page)
  // Konto von vor dieser Version: Hinweis nicht bestätigt
  const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
    data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
  })).json()
  const headers = { Authorization: su.token }
  const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').record.id)
  const before = await (await request.get(`/api/collections/core_profiles/records/${userId}`, { headers })).json()
  expect(before.disclaimer_at).toBeGreaterThan(0)
  const r = await request.patch(`/api/collections/core_profiles/records/${userId}`, { headers, data: { disclaimer_at: 0, changed: Date.now() } })
  expect(r.ok()).toBeTruthy()
  // neuerer Stand auf dem Server: das Gerät übernimmt ihn beim Laden
  await page.reload()
  const gate = page.getByRole('region', { name: 'Bevor es losgeht' })
  await expect(gate).toBeVisible({ timeout: 10_000 })
  await gate.getByRole('button', { name: 'Verstanden' }).click()
  await expect(nav(page, 'Konto')).toBeVisible()
  await expect.poll(async () => (await (await request.get(`/api/collections/core_profiles/records/${userId}`, { headers })).json()).disclaimer_at).toBeGreaterThan(0)
  await page.reload()
  await expect(nav(page, 'Konto')).toBeVisible()
  await expect(gate).toHaveCount(0)

  // Datenschutzseite: ohne eingetragenen Betreiber ein Hinweis
  await nav(page, 'Konto').click()
  await page.getByRole('button', { name: 'Datenschutz und Hinweise' }).click()
  await expect(page.getByRole('heading', { name: 'Datenschutz', level: 1 })).toBeVisible()
  await expect(page.getByTestId('privacy-operator-none')).toBeVisible()
  await page.getByRole('button', { name: 'Zurück zum Konto' }).click()
  await expect(page.getByTestId('app-version')).toHaveText('Zero to Hero Health 1.1.0-alpha.1 · Alpha')
  await page.getByRole('button', { name: 'Datenschutz und Hinweise' }).click()
  await expect(page.getByText('Wer den Server betreibt, hat technisch Zugriff')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Hinweis' })).toContainText('kein Medizinprodukt')

  // als Admin den Betreiber eintragen, dann sichtbar
  await request.patch(`/api/collections/users/records/${userId}`, { headers, data: { role: 'admin' } })
  await page.reload()
  await nav(page, 'Konto').click()
  const op = page.getByRole('region', { name: 'Betreiber' })
  await op.getByLabel('Name').fill('Familie Muster')
  await op.getByLabel('Kontakt (E-Mail oder Adresse)').fill('betrieb@example.test')
  await op.getByRole('button', { name: 'Speichern' }).click()
  await expect(op.getByRole('status')).toHaveText('Gespeichert.')
  await page.getByRole('button', { name: 'Datenschutz und Hinweise' }).click()
  await expect(page.getByTestId('privacy-operator')).toContainText('Familie Muster')
  await expect(page.getByTestId('privacy-operator')).toContainText('betrieb@example.test')
  // für die übrigen Tests wieder leeren
  const s = (await (await request.get(`/api/collections/core_settings/records?filter=${encodeURIComponent("key = 'operator'")}`, { headers })).json()).items[0]
  await request.patch(`/api/collections/core_settings/records/${s.id}`, { headers, data: { value: { name: '', contact: '' } } })
})

test('Betreiber: Eingabe bleibt, auch wenn der gespeicherte Stand langsam lädt', async ({ page, request }) => {
  // Antwort des Servers verzögern: die Eingabe fällt in die Ladezeit
  await page.route('**/api/core/operator', async (route) => {
    if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 1500))
    await route.continue()
  })
  await register(page)
  const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
    data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
  })).json()
  const headers = { Authorization: su.token }
  const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').record.id)
  await request.patch(`/api/collections/users/records/${userId}`, { headers, data: { role: 'admin' } })
  await page.reload()
  await nav(page, 'Konto').click()
  const op = page.getByRole('region', { name: 'Betreiber' })
  await op.getByLabel('Name').fill('Familie Langsam')
  await op.getByLabel('Kontakt (E-Mail oder Adresse)').fill('langsam@example.test')
  await page.waitForTimeout(2000)
  await expect(op.getByLabel('Name')).toHaveValue('Familie Langsam')
  await op.getByRole('button', { name: 'Speichern' }).click()
  await expect(op.getByRole('status')).toHaveText('Gespeichert.')
  const s = (await (await request.get(`/api/collections/core_settings/records?filter=${encodeURIComponent("key = 'operator'")}`, { headers })).json()).items[0]
  expect(s.value).toEqual({ name: 'Familie Langsam', contact: 'langsam@example.test' })
  // für die übrigen Tests wieder leeren
  await request.patch(`/api/collections/core_settings/records/${s.id}`, { headers, data: { value: { name: '', contact: '' } } })
})

test('Einrichtung: Auswahl bleibt, auch wenn die Einstellungen von Ernährung langsam laden', async ({ page }) => {
  // Antwort des Servers verzögern: die Auswahl fällt in die Ladezeit
  await page.route('**/api/collections/ernaehrung_settings/records?*', async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue()
  })
  const email = `e2e-${Date.now()}-z@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByRole('button', { name: 'Verstanden' }).click()
  await page.getByLabel('Geburtsjahr').fill('1990')
  await page.getByRole('button', { name: 'weiblich' }).click()
  await page.getByLabel('Größe in cm').fill('170')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByLabel('Aktuelles Gewicht in kg').fill('70')
  await page.getByRole('button', { name: /^Sitzend Bürojob/ }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Gewicht halten' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await page.getByRole('button', { name: 'Ernährung: aus' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  for (let i = 0; i < 4; i++) await page.getByRole('group').nth(i).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Weiter' }).click()
  const vegan = page.getByRole('button', { name: 'Vegan' })
  await vegan.click()
  await page.waitForTimeout(2000)
  await expect(vegan).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('button', { name: 'Fertig' })).toBeVisible()
})

test.describe('Ein Tag im Leben', () => {
  test.use({ timezoneId: 'Europe/Berlin' })

  test('einrichten, essen tracken, trainieren, Streaks, Kalender, Wochenbericht, Urlaub, Erinnerung zustellen', async ({ page, request, baseURL }) => {
    test.slow()
    const pushOrigin = baseURL!.replace(/:(\d+)$/, (_, p) => `:${Number(p) + 1}`)
    const endpoint = `${pushOrigin}/push/tag-${Date.now()}`
    await stubPush(page, endpoint)
    // Kalendertage in Ortszeit des Browsers (Berlin), nicht in der Zeitzone des Testrechners
    const [y, m, dd] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date()).split('-').map(Number)
    const day = (offset: number) => new Date(Date.UTC(y, m - 1, dd + offset)).toISOString().slice(0, 10)

    // Einrichten mit Ernährung und Bewegung (inkl. Haftungshinweis und Gewicht 80 kg)
    await registerWithNutrition(page, { bewegung: true })

    // Vorwoche: ein paar Tage getrackt, damit der Wochenbericht etwas zeigt (über die API)
    const mon = -((new Date(Date.UTC(y, m - 1, dd)).getUTCDay() + 6) % 7) - 7
    await page.evaluate(
      async (rows) => {
        const a = JSON.parse(localStorage.getItem('pocketbase_auth') || '{}')
        for (const [date, key, value, unit] of rows) {
          const r = await fetch('/api/collections/core_metrics/records', {
            method: 'POST',
            headers: { Authorization: a.token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ user: a.record.id, date, key, value, unit, source_module: String(key).split('.')[0] }),
          })
          if (!r.ok) throw new Error(await r.text())
        }
      },
      [
        [day(mon), 'ernaehrung.kcal', 1900, 'kcal'],
        [day(mon + 2), 'ernaehrung.kcal', 2100, 'kcal'],
        [day(mon + 1), 'bewegung.minuten', 40, 'min'],
        // Wochenziel galt schon vor der Vorwoche (die Einrichtung setzt es erst ab heute)
        [day(mon - 7), 'bewegung.wochenziel', 3, 'Trainings'],
      ] as [string, string, number, string][],
    )

    // Essen tracken
    await nav(page, 'Ernährung').click()
    const add = page.getByRole('dialog')
    await page.getByRole('button', { name: 'Frühstück: hinzufügen' }).click()
    await add.getByLabel('Bezeichnung (optional)').fill('Müsli')
    await add.getByLabel('Kalorien (kcal)').fill('400')
    await add.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
    await expect(page.getByTestId('day-kcal')).toHaveText('400')

    // Trainieren
    await nav(page, 'Bewegung').click()
    const training = page.getByRole('region', { name: 'Training', exact: true })
    await training.getByRole('button', { name: 'Training eintragen' }).click()
    const form = page.getByRole('dialog', { name: 'Training eintragen' })
    await form.getByLabel('Übung suchen').fill('ergometer')
    await form.getByRole('button', { name: /Fahrradergometer/ }).click()
    await form.getByLabel('Dauer in Minuten').fill('30')
    await form.getByRole('button', { name: 'Speichern' }).click()
    await expect(training.getByTestId('training-week')).toHaveText('Diese Woche: 1 von 3 Trainings')

    // Start: Streak und Wochenbericht der Vorwoche
    await nav(page, 'Start').click()
    const streaks = page.getByRole('region', { name: 'Streaks' })
    await expect(streaks.getByTestId('streak-ernaehrung-current')).toHaveText('1 Tag')
    const report = page.getByRole('region', { name: 'Wochenbericht' })
    await expect(report).toContainText('Getrackte Tage')
    await expect(report).toContainText('2.000 kcal')
    await expect(report).toContainText('1 von 3')

    // Kalender: heute mit Essen und Training
    await nav(page, 'Kalender').click()
    await page.getByTestId(`day-${day(0)}`).click()
    const details = page.getByTestId('calendar-day')
    await expect(details).toContainText('400 kcal')
    await expect(details).toContainText('Trainingszeit')

    // Erinnerungen an Kalorien und Wasser einschalten
    await nav(page, 'Konto').click()
    const reminders = page.getByRole('region', { name: 'Erinnerungen' })
    await reminders.getByTestId('reminder-ernaehrung.tracken').check()
    await expect(reminders.getByTestId('reminders-device')).toBeVisible()
    await reminders.getByTestId('reminder-ernaehrung.wasser').check()

    // Urlaub ab morgen
    const vac = page.getByRole('region', { name: 'Urlaub' })
    await vac.getByLabel('Von').fill(day(1))
    await vac.getByLabel('Bis').fill(day(3))
    await vac.getByRole('button', { name: 'Urlaub eintragen' }).click()
    await expect(vac.getByRole('list', { name: 'Urlaub' }).getByRole('listitem')).toHaveCount(1)

    // Versand mit künstlicher Uhr (Ortszeit Berlin)
    const su = await (await request.post('/api/collections/_superusers/auth-with-password', {
      data: { identity: 'admin@example.test', password: 'admin-passwort-123' },
    })).json()
    const headers = { Authorization: su.token }
    const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth') || '{}').record.id)
    await expect
      .poll(async () => Object.keys((await (await request.get(`/api/collections/core_reminders/records/${userId}`, { headers })).json()).items ?? {}).length)
      .toBe(2)
    await expect
      .poll(async () => (await (await request.get(`/api/collections/core_vacations/records?filter=${encodeURIComponent(`user = "${userId}"`)}`, { headers })).json()).items.length)
      .toBe(1)
    const at = (offset: number, h: number) =>
      page.evaluate(([offset, h]) => {
        const d = new Date()
        d.setDate(d.getDate() + offset)
        d.setHours(h, 0, 0, 0)
        return d.toISOString().replace('T', ' ')
      }, [offset, h] as const)
    const run = async (now: string) => (await (await request.post('/api/core/push/run', { headers, data: { now } })).json()).reminders
    const inbox = async () => (await (await request.post('/api/core/push/inbox', { data: { endpoint } })).json()).messages.map((m: { title: string }) => m.title)

    // 15:00: noch kein Wasser eingetragen, also Erinnerung
    expect(await run(await at(0, 15))).toBe(1)
    expect(await inbox()).toEqual(['Wasser'])
    // 19:00: Kalorien sind getrackt, keine Erinnerung
    expect(await run(await at(0, 19))).toBe(0)
    expect(await inbox()).toEqual([])
    // morgen im Urlaub: nichts
    expect(await run(await at(1, 15))).toBe(0)
    expect(await run(await at(1, 19))).toBe(0)
  })
})

test('Startseite: Wochenleiste und Eintragen-Knopf führen zum Bereich', async ({ page }) => {
  await registerWithNutrition(page, { bewegung: true })
  await nav(page, 'Start').click()
  // Wochenleiste: sieben Tage, heute markiert, noch nichts getrackt
  const week = page.getByTestId('week-strip')
  await expect(week.getByRole('listitem')).toHaveCount(7)
  await expect(week.getByRole('listitem', { name: /: nichts getrackt$/ })).toHaveCount(7)

  // Eintragen → Bewegung öffnet die Seite des Moduls
  await page.getByTestId('fab').click()
  const sheet = page.getByRole('dialog', { name: 'Was möchtest du eintragen?' })
  await sheet.getByRole('button', { name: 'Bewegung' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Bewegung', level: 1 })).toBeVisible()

  // nur auf der Startseite
  await expect(page.getByTestId('fab')).toHaveCount(0)

  // Eintragen → Gewicht springt zur Gewichtskarte und setzt den Fokus ins Feld
  await nav(page, 'Start').click()
  await page.getByTestId('fab').click()
  await page.getByRole('dialog', { name: 'Was möchtest du eintragen?' }).getByRole('button', { name: 'Gewicht' }).click()
  await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible()
  await expect(page.locator('#gewicht input')).toBeFocused()

})

test('Live-Stoppuhr: Vollbild, Warm-up überspringen oder abbrechen', async ({ page }) => {
  await page.clock.install()
  await registerWithNutrition(page, { bewegung: true })
  await nav(page, 'Bewegung').click()
  const card = page.getByRole('region', { name: 'Live mitstoppen' })
  await card.getByRole('button', { name: 'Fahrradergometer' }).click()
  const live = page.getByRole('dialog', { name: 'Live: Fahrradergometer' })
  // Vollbild: die Stoppuhr füllt den ganzen Bildschirm
  const box = await live.boundingBox()
  const vp = page.viewportSize()!
  expect([box?.x, box?.y, box?.width, box?.height]).toEqual([0, 0, vp.width, vp.height])
  await live.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(live).toHaveCount(0)
  await expect(card.getByTestId('live-running')).toHaveCount(0)
  await card.getByRole('button', { name: 'Fahrradergometer' }).click()
  await live.getByRole('button', { name: 'Sofort los' }).click()
  await expect(live.getByTestId('warmup')).toHaveCount(0)
  await page.clock.fastForward(65_000)
  await expect(live.getByTestId('live-time')).toHaveText(/^1:0\d$/)
})
