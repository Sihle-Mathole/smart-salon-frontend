import { expect, test, type Locator, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'

const report = {
  openings: { tracked: 8, booked: 5, completed: 2, upcoming: 1, cancelled: 1, noShow: 1, awaitingOutcome: 0 },
  reception: { total: 6, accepted: 2, declined: 1, expired: 1, pending: 1, withdrawn: 1, unavailable: 0 },
  automatic: { total: 12, accepted: 5, declined: 3, expired: 1, pending: 1, withdrawn: 1, unavailable: 1 },
}

async function fixture(page: Page, role = 'Owner') {
  const state = { fail: false, from: [] as string[] }
  await page.route('**/api/**', route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === '/api/salon/dashboard') return route.fulfill({ json: {
      revenue: 6400, completedVisits: 10, todayBookings: 1, totalBookings: 12, pendingToday: 0, customerCount: 8,
      trends: [], popularServices: [], staffPerformance: [], statuses: [],
    } })
    if (pathname === '/api/salon/collections') return route.fulfill({ json: {
      received: 0, reversed: 0, net: 0, completedValue: 6400, outstanding: 6400, methods: [], entries: [], unpaid: [],
    } })
    if (pathname === '/api/salon/walk-in-queue-outcomes') return route.fulfill({ json: emptyWalkInQueueOutcomes })
    if (pathname === '/api/salon/visit-timing') return route.fulfill({ json: emptyVisitTiming })
    if (pathname === '/api/salon/waitlist-performance') {
      const from = searchParams.get('from')!
      expect(searchParams.get('to')).toBe(today())
      state.from.push(from)
      if (state.fail) return route.fulfill({ status: 503, json: { title: 'Waitlist performance is temporarily unavailable.' } })
      if (from === shiftDate(today(), -6)) return route.fulfill({ json: emptyWaitlistPerformance })
      if (from === shiftDate(today(), -89)) return route.fulfill({
        json: { ...emptyWaitlistPerformance, reception: report.reception },
      })
      return route.fulfill({ json: report })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, panel: Locator, state: string) {
  if (!process.env.CAPTURE_WAITLIST_PERFORMANCE) return
  const file = `.impeccable/review/waitlist-performance-${state}-${page.viewportSize()!.width}`
  await page.evaluate(() => document.fonts.ready)
  await panel.screenshot({ path: `${file}.png`, animations: 'disabled' })
  if (state === 'populated') {
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `${file}-context.png`, fullPage: true, animations: 'disabled' })
  }
}

for (const width of [320, 390, 768, 1440]) {
  test(`owner sees opening and offer outcomes for 30 days at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await page.goto('/app/reports')
    await expect(page.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-pressed', 'true')
    const panel = page.getByRole('region', { name: 'Waitlist performance', exact: true })
    const openings = panel.getByRole('region', { name: 'Openings tracked by automatic matching' })
    await expect(openings.locator('dd')).toHaveText(['8', '5', '2', '1', '1', '1', '0'])
    const offers = panel.getByRole('table', { name: 'Offer outcomes' })
    await expect(offers.getByRole('columnheader')).toHaveText(['Outcome', 'Reception', 'Automatic'])
    await expect(offers.getByRole('row', { name: 'Accepted 2 5' })).toBeVisible()
    await expect(offers.getByRole('row', { name: 'Total offers 6 12' })).toBeVisible()
    expect(state.from.at(-1)).toBe(shiftDate(today(), -29))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, panel, 'populated')
  })
}

test('the report recovers from an error and follows the shared period filter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.fail = true
  await page.goto('/app/reports')
  const panel = page.getByRole('region', { name: 'Waitlist performance', exact: true })
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable')
  await capture(page, panel, 'error')
  state.fail = false
  await panel.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(panel.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect(panel.getByRole('heading', { name: 'No waitlist activity in this period' })).toBeVisible()
  await capture(page, panel, 'empty')
  await page.getByRole('button', { name: 'Last 90 days' }).click()
  await expect(panel.getByText('No openings were tracked in this period.')).toBeVisible()
  await expect(panel.getByRole('row', { name: 'Total offers 6 0' })).toBeVisible()
})

test('reception cannot load the report', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.goto('/app/reports')
  await expect(page.getByText('This page is for salon owners')).toBeVisible()
  expect(state.from).toHaveLength(0)
})
