import { test, expect, type Page } from '@playwright/test'

const password = 'passwort-12345'

async function register(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Noch kein Konto? Registrieren' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel(/Passwort/).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()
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
  await expect(section).toContainText('Es sind keine Module eingebaut.')
})
