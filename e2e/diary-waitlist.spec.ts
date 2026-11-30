import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { dateKey, longDate, shiftDate } from '../src/lib/format'

const date = shiftDate(dateKey(new Date().toISOString()), 1)
const at = (hour: string, day = date) => `${day}T${hour}:00+02:00`
const opening = { start: at('09:00'), end: at('11:00') }
const clients = [
  { id: 'lerato', name: 'Lerato Dlamini', serviceName: 'Colour touch-up', price: 430, start: at('09:30'), end: at('10:30') },
  { id: 'maya', name: 'Maya Jacobs', serviceName: 'Wash and style', price: 250, start: at('09:00'), end: at('10:00') },
]
const root = '/api/salon/waitlist'

async function fixture(page: Page, { role = 'Owner', paused = false, conflict = false } = {}) {
  let releaseAvailability!: () => void
  const availabilityReady = new Promise<void>(resolve => { releaseAvailability = resolve })
  const state = { sent: 0, conflict, searches: 0, openingSearches: 0, releaseAvailability }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    switch (url.pathname) {
      case '/api/auth/refresh':
        return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2099-01-01', name: 'Nandi Mokoena', role, salonName: 'Lumière Studio', salonSlug: 'synthetic', staffId: role === 'Stylist' ? 'ava' : null } })
      case '/api/salon/appointments':
        return route.fulfill({ json: [
          { id: 'visit', reference: 'SS-EXAMPLE', customerName: 'Zinhle Naidoo', serviceId: 'style', serviceName: 'Wash and style',
            staffId: 'ava', staffName: 'Ava Mokoena', staffColor: '#245849', status: 'Confirmed', price: 250, start: at('11:00'), end: at('12:00') },
        ] })
      case root + '/settings':
        return route.fulfill({ json: { enabled: !paused, offerMinutes: 60, automationEnabled: true } })
      case '/api/salon/staff':
        return route.fulfill({ json: [
          { id: 'ava', name: 'Ava Mokoena', active: true, serviceIds: ['colour', 'style'] },
          { id: 'leah', name: 'Leah Williams', active: true, serviceIds: ['style'] },
          { id: 'inactive', name: 'Inactive stylist', active: false, serviceIds: ['style'] },
        ] })
      case root + '/diary/openings': {
        const day = url.searchParams.get('date')!
        if (++state.openingSearches === 2 && conflict) await availabilityReady
        const openings = url.searchParams.get('staffId') === 'ava'
          ? [{ start: at('09:00', day), end: at('11:00', day) }, { start: at('15:00', day), end: at('17:00', day) }]
          : []
        return route.fulfill({ json: { enabled: true, openings } })
      }
      case root + '/diary/matches':
        expect(url.searchParams.get('staffId')).toBe('ava')
        state.searches++
        return route.fulfill({ json: url.searchParams.get('start') === opening.start && (state.searches === 1 || !conflict) ? clients : [] })
      case root + '/diary/lerato/offers': {
        expect(request.method()).toBe('POST')
        expect(request.postDataJSON()).toEqual({ staffId: 'ava', start: clients[0].start, end: clients[0].end, price: clients[0].price })
        if (state.conflict) {
          state.conflict = false
          return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Refresh the matches or change the opening.' } })
        }
        state.sent++
        return route.fulfill({ json: { offer: { delivery: 'Queued' } } })
      }
      default:
        throw new Error(`Unexpected synthetic request ${url.pathname}`)
    }
  })
  return state
}

async function capture(page: Page, state: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/diary-waitlist-${state}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' })
}

async function review(page: Page) {
  await page.getByRole('button', { name: 'Fill from waitlist' }).click()
  const dialog = page.getByRole('dialog', { name: 'Fill from waitlist' })
  await dialog.getByLabel('Team member').selectOption('ava')
  await dialog.getByLabel('Free interval').selectOption(opening.start)
  await dialog.getByRole('button', { name: 'Find matching clients' }).click()
  await expect(dialog.getByRole('radio').first()).toBeVisible()
  return dialog
}

for (const width of [320, 390, 768, 1440]) {
  test(`select a diary opening and queue one email at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, { role: width === 390 ? 'Receptionist' : 'Owner' })
    await page.goto(`/app/calendar?date=${date}`)
    await expect(page.getByRole('button', { name: 'Fill from waitlist' })).toBeVisible()
    if (width === 390 || width === 1440) await capture(page, 'calendar')
    const dialog = await review(page)
    await expect(dialog.getByRole('heading', { name: 'Matching clients' })).toBeFocused()
    await expect(dialog.getByRole('radio').first()).toHaveAccessibleName(/Lerato Dlamini.*09:30/)
    await expect(dialog.getByRole('button', { name: 'Send email offer' })).toBeDisabled()
    expect(state.sent).toBe(0)
    await dialog.getByRole('radio', { name: /Lerato Dlamini/ }).check()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy()
    await capture(page, 'matches')
    await dialog.getByRole('button', { name: 'Send email offer' }).click()
    await expect(dialog.getByRole('heading', { name: 'Email offer queued' })).toBeFocused()
    expect(state.sent).toBe(1)
    if (width === 390) await capture(page, 'queued')
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('button', { name: 'Fill from waitlist' })).toBeFocused()
  })
}

test('refreshes the matches after a conflict and lets staff change the opening', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, { conflict: true })
  await page.goto(`/app/appointments?date=${date}`)
  const dialog = await review(page)
  await dialog.getByRole('radio').first().check()
  await dialog.getByRole('button', { name: 'Send email offer' }).click()
  await expect(dialog.getByRole('alert')).toContainText('no longer available')
  await expect(dialog.getByRole('button', { name: 'Send email offer' })).toBeDisabled()
  await capture(page, 'conflict')
  await dialog.getByRole('button', { name: 'Refresh matches' }).click()
  await expect(dialog.getByRole('heading', { name: 'Matching clients' })).toBeFocused()
  await expect(dialog.getByText('No waiting clients fit this opening.', { exact: false })).toBeVisible()
  await dialog.getByRole('button', { name: 'Change opening' }).click()
  await expect(dialog.getByLabel('Free interval')).toBeDisabled()
  await expect(dialog.getByLabel('Team member')).toBeFocused()
  state.releaseAvailability()
  await expect(dialog.getByLabel('Free interval')).toHaveValue(opening.start)
  await capture(page, 'opening')
  await dialog.getByLabel('Team member').selectOption('leah')
  await expect(dialog.getByRole('status')).toHaveText('This team member has no openings on this date.')
  expect(state.sent).toBe(0)
})

test('each week column opens the flow for its own date and shows a paused waitlist', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await fixture(page, { paused: true })
  await page.goto(`/app/calendar?date=${date}`)
  await page.getByRole('button', { name: 'Week' }).click()
  const week = page.getByRole('region', { name: 'Weekly appointment calendar' })
  const triggers = week.getByRole('button', { name: /Fill from waitlist for/ })
  await expect(triggers).toHaveCount(7)
  for (let i = 0; i < 7; i++) await expect(triggers.nth(i)).toHaveAccessibleName('Fill from waitlist for ' + longDate(shiftDate(date, i)))
  await capture(page, 'week')
  const displayDate = longDate(shiftDate(date, 1))
  await triggers.nth(1).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAccessibleDescription(displayDate + ' · SAST')
  await expect(dialog.getByText('The owner has paused the waitlist.')).toBeVisible()
})

test('stylist access to the diary does not expose waitlist actions', async ({ page }) => {
  await fixture(page, { role: 'Stylist' })
  await page.goto(`/app/calendar?date=${date}`)
  await expect(page.getByRole('region', { name: 'Daily appointment calendar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fill from waitlist' })).toHaveCount(0)
})
