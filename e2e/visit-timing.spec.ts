import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'

const morning = { measuredVisits: 8, medianWaitMinutes: 10, medianDelayMinutes: 2 }
const midday = { measuredVisits: 4, medianWaitMinutes: 24.5, medianDelayMinutes: 17 }
const report = {
  overall: { measuredVisits: 12, medianWaitMinutes: 14, medianDelayMinutes: 5.5 },
  weekdays: [
    { weekday: 'Monday', bookedTimeBand: null, timing: morning },
    { weekday: 'Monday', bookedTimeBand: 'BeforeNoon', timing: morning },
    { weekday: 'Saturday', bookedTimeBand: null, timing: midday },
    { weekday: 'Saturday', bookedTimeBand: 'NoonToThree', timing: midday },
  ],
}

async function fixture(page: Page, role = 'Owner', fail = false) {
  const state = { fail, periods: [] as string[] }
  await page.route('**/api/**', route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === '/api/salon/dashboard') return route.fulfill({ json: {
      revenue: 6400, completedVisits: 12, todayBookings: 1, totalBookings: 12, pendingToday: 0, customerCount: 8,
      trends: [], popularServices: [], staffPerformance: [], statuses: [],
    } })
    if (pathname === '/api/salon/collections') return route.fulfill({ json: {
      received: 0, reversed: 0, net: 0, completedValue: 6400, outstanding: 6400, methods: [], entries: [], unpaid: [],
    } })
    if (pathname === '/api/salon/waitlist-performance') return route.fulfill({ json: emptyWaitlistPerformance })
    if (pathname === '/api/salon/walk-in-queue-outcomes') return route.fulfill({ json: emptyWalkInQueueOutcomes })
    if (pathname === '/api/salon/visit-timing') {
      const from = searchParams.get('from')!
      expect(searchParams.get('to')).toBe(today())
      state.periods.push(from)
      if (state.fail) return route.fulfill({ status: 503, json: { title: 'Wait times are temporarily unavailable.' } })
      return route.fulfill({ json: from === shiftDate(today(), -6) ? emptyVisitTiming : report })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

const reportPanel = (page: Page) => page.getByRole('region', { name: 'Wait times & punctuality' })

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_VISIT_TIMING) return
  await page.evaluate(() => document.fonts.ready)
  const path = `.impeccable/review/visit-timing-${state}-${page.viewportSize()!.width}`
  await reportPanel(page).screenshot({ path: `${path}.png`, animations: 'disabled' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `${path}-context.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`owners can compare weekdays by booked time at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await page.goto('/app/reports')
    const panel = reportPanel(page)
    const byWeekday = panel.getByRole('table', { name: 'By weekday' })
    await expect(page.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 })
    await expect(panel.getByText('12 measured visits across the selected period')).toBeVisible()
    await expect(panel.locator('dd strong')).toHaveText(['14 min', '5,5 min'])
    await expect(byWeekday.getByRole('row', { name: /^Monday/ }).getByRole('cell')).toHaveText(['10 min', '2 min', '8'])
    await expect(byWeekday.getByRole('row', { name: /^Tuesday/ }).getByRole('cell')).toHaveText(['—', '—', '0'])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    expect(await byWeekday.evaluate(table => table.getBoundingClientRect().right))
      .toBeLessThanOrEqual((await panel.boundingBox())!.x + (await panel.boundingBox())!.width)
    expect(state.periods).toContain(shiftDate(today(), -29))
    await capture(page, 'populated')

    const select = panel.getByRole('combobox', { name: 'Booked time' })
    await select.selectOption('NoonToThree')
    await expect(byWeekday.getByRole('row', { name: /^Monday/ }).getByRole('cell')).toHaveText(['—', '—', '0'])
    await expect(byWeekday.getByRole('row', { name: /^Saturday/ }).getByRole('cell')).toHaveText(['24,5 min', '17 min', '4'])
    await expect(panel.getByText('12 measured visits across the selected period')).toBeVisible()

    await select.selectOption('ThreeOrLater')
    await expect(panel.getByRole('status')).toHaveText('No measured visits at this booked time.')
    await select.selectOption('All')
    await expect(byWeekday).toBeVisible()
  })
}

test('report recovers from an error and follows the dashboard period', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Owner', true)
  await page.goto('/app/reports')
  const panel = reportPanel(page)
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable')
  await capture(page, 'error')
  state.fail = false
  await panel.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(panel.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect(panel.getByRole('heading', { name: 'No measured visits in this period' })).toBeVisible()
  expect(state.periods).toContain(shiftDate(today(), -6))
  await capture(page, 'empty')
})

test('reception cannot load wait times and punctuality', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.goto('/app/reports')
  await expect(page.getByText('This page is for salon owners')).toBeVisible()
  expect(state.periods).toHaveLength(0)
})
