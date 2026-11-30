import { expect, test, type Page } from '@playwright/test'

const customer = 'Synthetic Client'
const visitId = 'completed-colour'
const emptyVisitId = 'completed-trim'
const historyPath = '/api/salon/customers/client-1/history'
const contactsPath = (id: string) => `/api/salon/customers/due-for-rebooking/${id}/contacts`
const callbackNote = 'Client asked for a call after lunch before booking their next colour touch-up.'
const visits = [
  { id: 'return-visit', serviceName: 'Colour touch-up', start: '2030-11-26T10:00:00+02:00', status: 'Confirmed' },
  { id: visitId, serviceName: 'Colour touch-up', start: '2030-11-02T10:00:00+02:00', status: 'Completed' },
  { id: emptyVisitId, serviceName: 'Fringe trim', start: '2030-10-09T09:00:00+02:00', status: 'Completed' },
].map(visit => ({ ...visit, staffName: 'Mia Dlamini', price: 620 }))

async function openClientHistory(page: Page, role = 'Receptionist') {
  await page.route('**/api/**', async route => {
    const { pathname: path, searchParams } = new URL(route.request().url())
    if (path === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Reception',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (path === '/api/salon/customers') return route.fulfill({ json: [{
      id: 'client-1', name: customer, mobile: '0821112222', email: 'client@example.test',
      notes: '', completedVisits: 2, lastVisit: visits[1].start,
      consentAt: '2030-10-01T10:00:00+02:00', followUpOptOut: false,
    }] })
    if (path === historyPath) return route.fulfill({ json: visits })
    if (path === contactsPath(visitId)) {
      expect(route.request().method()).toBe('GET')
      const base = { recordedBy: 'Mia Dlamini', recordedAt: '2030-11-10T09:30:00Z' }
      return route.fulfill({ json: searchParams.get('before') === '2'
        ? { items: [{ ...base, version: 1, callbackDate: null, note: 'Left a voicemail.' }], hasMore: false }
        : { items: [{ ...base, version: 2, callbackDate: '2030-11-12', note: callbackNote }], hasMore: true } })
    }
    if (path === contactsPath(emptyVisitId)) return route.fulfill({ json: { items: [], hasMore: false } })
    if (path === '/api/salon/customers/due-for-rebooking') {
      return route.fulfill({ json: { items: [], hasMore: false } })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('/app/customers')
  await page.getByRole('button', { name: `View ${customer}` }).click()
  const profile = page.getByRole('dialog', { name: customer })
  await profile.getByRole('button', { name: 'Booking history' }).click()
  await expect(profile.getByText('Confirmed', { exact: true })).toBeVisible()
  return profile
}

async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE_CLIENT_HISTORY) return
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/client-follow-ups-${name}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`reads follow-ups after rebooking at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const requests: string[] = []
    page.on('request', request => {
      if (new URL(request.url()).pathname.endsWith('/contacts')) requests.push(request.url())
    })
    const profile = await openClientHistory(page, width === 1440 ? 'Owner' : 'Receptionist')
    const colour = profile.locator('.client-visit').filter({ hasText: 'Saturday, 2 November 2030' })
    const followUps = colour.getByRole('button', { name: 'View follow-ups' })
    await expect(profile.getByRole('button', { name: 'View follow-ups' })).toHaveCount(2)
    expect(requests).toEqual([])
    await followUps.focus()
    await page.keyboard.press('Enter')
    await expect(colour.getByText(callbackNote)).toBeVisible()
    await expect(colour.getByText('Callback for Tuesday, 12 November 2030')).toBeVisible()
    await expect(colour.getByText(/Mia Dlamini · .*at 11:30 SAST/)).toBeVisible()
    await expect(colour.getByRole('button', { name: 'Hide follow-ups' })).toBeFocused()
    await expect(colour.getByRole('button', { name: 'Hide follow-ups' })).toHaveAttribute('aria-expanded', 'true')
    await expect(profile.getByRole('textbox')).toHaveCount(0)
    expect([...new Set(requests.map(url => new URL(url).pathname))]).toEqual([contactsPath(visitId)])
    expect(await page.locator('.dialog-body').evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(
      await page.locator('.dialog-body').evaluate(el => el.clientWidth))
    await capture(page, `${width}`)
  })
}

test('pages through earlier contacts and clears the open visit when switching', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const profile = await openClientHistory(page)
  const colour = profile.locator('.client-visit').filter({ hasText: 'Saturday, 2 November 2030' })
  const trim = profile.locator('.client-visit').filter({ hasText: 'Fringe trim' })
  await colour.getByRole('button', { name: 'View follow-ups' }).click()
  await colour.getByRole('button', { name: 'Older contacts' }).click()
  await expect(colour.getByRole('heading', { name: 'Previous contacts' })).toBeFocused()
  await expect(colour.getByText('Left a voicemail.')).toBeVisible()
  await colour.getByRole('button', { name: 'Latest contacts' }).click()
  await expect(colour.getByText(callbackNote)).toBeVisible()
  await trim.getByRole('button', { name: 'View follow-ups' }).click()
  await expect(trim.getByText('No contact has been recorded for this visit.')).toBeVisible()
  await expect(colour.getByText(callbackNote)).toHaveCount(0)
  await capture(page, 'empty')
  await trim.getByRole('button', { name: 'Hide follow-ups' }).click()
  await expect(profile.getByRole('heading', { name: 'Previous contacts' })).toHaveCount(0)
})

test('can retry when the follow-up request fails', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const profile = await openClientHistory(page)
  let fail = true
  await page.route(`**${contactsPath(visitId)}`, route => fail
    ? route.fulfill({ status: 503, json: { title: 'Unable to load contact history.' } })
    : route.fallback())
  await profile.locator('.client-visit').filter({ hasText: 'Saturday, 2 November 2030' })
    .getByRole('button', { name: 'View follow-ups' }).click()
  await expect(profile.getByRole('alert')).toHaveText(/Unable to load contact history/)
  await capture(page, 'error-390')
  fail = false
  await profile.getByRole('button', { name: 'Try again' }).focus()
  await page.keyboard.press('Enter')
  await expect(profile.getByText(callbackNote)).toBeVisible()
  await expect(profile.getByRole('heading', { name: 'Previous contacts' })).toBeFocused()
  await capture(page, 'recovered-390')
})
