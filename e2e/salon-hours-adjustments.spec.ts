import { expect, test, type Locator, type Page } from '@playwright/test'

const sunday = '2026-11-29'
const monday = '2026-11-30'
const endpoint = '/api/salon/settings/hours-adjustments'
const hours = [1, 2, 3, 4, 5, 6].map(day => ({ day, open: '09:00:00', close: '18:00:00' }))
const opening = { date: sunday, open: '09:00:00', close: '13:00:00' }
const closure = { date: monday, open: null, close: null }
const settings = {
  name: 'Example Studio', slug: 'example-studio', description: '', address: '',
  phone: '0820000000', email: 'example@example.test', timeZone: 'Africa/Johannesburg',
  logoUrl: null, accentColor: '#245849', hours,
}

async function fixture(page: Page, { conflict = false, publicPage = false } = {}) {
  await page.clock.setFixedTime(new Date('2026-11-24T10:00:00+02:00'))
  let adjustments: { date: string; open: string | null; close: string | null }[] = publicPage ? [opening, closure] : []
  const writes: { path: string; method: string; body: unknown }[] = []
  await page.route('**/api/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const method = request.method()
    if (method === 'PUT' || method === 'DELETE') writes.push({ path, method, body: request.postDataJSON() })
    if (path === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Example Owner', role: 'Owner',
      salonName: settings.name, salonSlug: settings.slug, staffId: null,
    } })
    if (path === '/api/salon/settings') return route.fulfill({ json: settings })
    if (path === '/api/public/salons/example-studio') return route.fulfill({ json: {
      ...settings, hoursAdjustments: adjustments, waitlistEnabled: true,
      services: [{ id: 'wash', name: 'Wash and style', description: 'Wash and style.', durationMinutes: 60, price: 250, category: 'Hair' }],
      staff: [{ id: 'stylist', name: 'Leah Mohale', title: 'Stylist', color: '#245849', serviceIds: ['wash'] }],
    } })
    if (path === '/api/public/salons/example-studio/availability') return route.fulfill({ json:
      url.searchParams.get('date') === sunday ? [{ start: `${sunday}T10:00:00+02:00`, staffId: 'stylist', staffName: 'Leah Mohale' }] : [],
    })
    if (path === endpoint) return route.fulfill({ json: { weeklyHours: hours, adjustments } })
    if (path.startsWith(endpoint + '/')) {
      if (conflict) return route.fulfill({ status: 409, json: {
        title: 'Reschedule or cancel the affected appointments before changing these hours.',
        appointments: [{ id: 'visit', reference: 'SS-EXAMPLE', customerName: 'Amara Dlamini',
          serviceName: 'Wash and style', start: `${monday}T10:00:00+02:00`, end: `${monday}T11:00:00+02:00` }],
      } })
      const date = path.slice(endpoint.length + 1)
      adjustments = adjustments.filter(change => change.date !== date)
      if (method === 'PUT') {
        const { open, close } = request.postDataJSON()
        adjustments.push({ date, open, close })
      }
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith('/settings')) return route.fulfill({ json: {
      enabled: false, sendAt: '08:00:00', hours: 24, reminderHours: 24, delayHours: 24,
      message: '', feedbackUrl: null, deliveryMode: 'Preview',
    } })
    return route.fulfill({ json: [] })
  })
  return writes
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Adjust hours for a date' })

async function expectAboveActions(editor: Locator, result: Locator) {
  await expect.poll(async () => {
    const bounds = await result.boundingBox()
    const body = await editor.locator('.dialog-body').boundingBox()
    const actions = await editor.locator('.shift-adjustment-actions').boundingBox()
    return !!bounds && !!body && !!actions && bounds.y >= body.y && bounds.y + bounds.height <= actions.y + 1
  }).toBe(true)
}

async function capture(page: Page, state: string, selector = dialog(page)) {
  if (!process.env.CAPTURE_SALON_HOURS) return
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.scrollTo(0, 0))
  const path = `.impeccable/review/salon-hours-${state}-${page.viewportSize()!.width}`
  await page.screenshot({ path: path + '-context.png', fullPage: true, animations: 'disabled' })
  await selector.screenshot({ path: path + '.png', animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`owner opens one Sunday and restores regular hours at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 900 })
    const writes = await fixture(page)
    await page.goto('/app/settings')
    const trigger = page.getByRole('button', { name: 'Adjust hours for a date' })
    await trigger.click()
    const editor = dialog(page)
    const date = editor.getByLabel('Date', { exact: true })
    await date.fill(sunday)
    await expect(editor.getByText('Closed', { exact: true })).toBeVisible()
    await editor.getByLabel('Opens').fill('09:00')
    await editor.getByLabel('Closes').fill('13:00')
    expect(await editor.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
    await capture(page, 'editor')
    const save = editor.getByRole('button', { name: 'Save hours' })
    await expect(save).toBeInViewport({ ratio: 1 })
    await save.click()
    await expect(editor.getByRole('status')).toHaveText(/Hours saved for Sunday, 29 November/)
    expect(writes).toEqual([{ path: endpoint + '/' + sunday, method: 'PUT', body: {
      closed: false, open: '09:00:00', close: '13:00:00',
    } }])
    const restore = editor.getByRole('button', { name: 'Restore usual hours' })
    await expect(restore).toBeInViewport({ ratio: 1 })
    await expectAboveActions(editor, editor.getByRole('status'))
    await capture(page, 'saved')
    await restore.click()
    await expect(editor.getByRole('status')).toHaveText(/Usual hours restored for Sunday, 29 November/)
    await expectAboveActions(editor, editor.getByRole('status'))
    await expect(date).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  })
}

test('conflict lists linked visits and keeps the closure draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const writes = await fixture(page, { conflict: true })
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Adjust hours for a date' }).click()
  const editor = dialog(page)
  await editor.getByLabel('Date', { exact: true }).fill(monday)
  const openingChoice = editor.getByLabel('Opening for this date')
  await openingChoice.selectOption('closed')
  await expect(editor.getByLabel('Closes')).toHaveCount(0)
  await editor.getByRole('button', { name: 'Save hours' }).click()
  await expect(editor.getByRole('alert')).toContainText('affected appointments')
  await expect(editor.getByRole('link', { name: /Amara Dlamini/ })).toHaveAttribute('href', `/app/appointments?date=${monday}&appointment=visit`)
  await expect(openingChoice).toHaveValue('closed')
  expect(writes).toEqual([{ path: endpoint + '/' + monday, method: 'PUT', body: { closed: true, open: null, close: null } }])
  await capture(page, 'conflict')
})

test('shortening hours brings a conflict and its recovery link above the actions on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await fixture(page, { conflict: true })
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Adjust hours for a date' }).click()
  const editor = dialog(page)
  await editor.getByLabel('Date', { exact: true }).fill(monday)
  await editor.getByLabel('Closes').fill('10:30')
  const save = editor.getByRole('button', { name: 'Save hours' })
  await save.click()
  await expectAboveActions(editor, editor.getByRole('alert'))
  await expectAboveActions(editor, editor.getByRole('link', { name: /Amara Dlamini/ }))
  await expect(save).toBeInViewport({ ratio: 1 })
  await capture(page, 'short-conflict')
})

test('public profile and booking explain the special opening and closure', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await fixture(page, { publicPage: true })
  await page.goto('/s/example-studio')
  const upcoming = page.locator('.public-hours-adjustments')
  await expect(upcoming).toContainText('09:00–13:00')
  await expect(upcoming).toContainText('Closed')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321)
  await capture(page, 'public', page.locator('.opening-hours'))
  await page.getByRole('button', { name: 'Book Wash and style' }).click()
  const date = page.getByLabel('Appointment date')
  await date.fill(sunday)
  await expect(page.getByText('Special hours for this date: 09:00–13:00 SAST.')).toBeVisible()
  await expect(page.getByRole('button', { name: '10:00', exact: true })).toBeVisible()
  await date.fill(monday)
  await expect(page.getByText('The salon is closed on this date.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No appointments on this date' })).toBeVisible()
  await expect(page.getByRole('button', { name: '10:00', exact: true })).toHaveCount(0)
})
