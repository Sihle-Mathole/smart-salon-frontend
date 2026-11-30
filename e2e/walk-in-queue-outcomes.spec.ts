import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'

const counts = (joined: number, booked: number, leftWithoutService: number) =>
  ({ joined, booked, leftWithoutService, noRecordedOutcome: joined - booked - leftWithoutService })
const report = {
  overall: counts(14, 8, 4),
  untilServiceStart: { samples: 5, medianMinutes: 19.5 },
  untilDeparture: { samples: 4, medianMinutes: 28 },
  breakdown: [
    { serviceId: 'wash', serviceName: 'Wash and style', weekday: 'Saturday', arrivalTimeBand: 'BeforeNoon', counts: counts(6, 3, 2) },
    { serviceId: 'braids', serviceName: 'Protective braids and scalp treatment', weekday: 'Saturday', arrivalTimeBand: 'BeforeNoon', counts: counts(3, 2, 1) },
    { serviceId: 'wash', serviceName: 'Wash and style', weekday: 'Monday', arrivalTimeBand: 'NoonToThree', counts: counts(3, 2, 1) },
    { serviceId: 'wash', serviceName: 'Wash and style', weekday: 'Friday', arrivalTimeBand: 'ThreeOrLater', counts: counts(2, 1, 0) },
  ],
}
const noMeasuredWait = {
  ...emptyWalkInQueueOutcomes,
  overall: counts(2, 1, 0),
  breakdown: [{ ...report.breakdown[3], counts: counts(2, 1, 0) }],
}

const panelOf = (page: Page) => page.getByRole('region', { name: 'Walk-in queue outcomes' })

async function fixture(page: Page, role = 'Owner', failed = false) {
  const state = { failed, periods: [] as string[] }
  await page.route('**/api/**', route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === '/api/salon/dashboard') return route.fulfill({ json: {
      revenue: 6400, completedVisits: 12, todayBookings: 1, totalBookings: 12, pendingToday: 0,
      customerCount: 8, trends: [], popularServices: [], staffPerformance: [], statuses: [],
    } })
    if (pathname === '/api/salon/collections') return route.fulfill({ json: {
      received: 0, reversed: 0, net: 0, completedValue: 6400, outstanding: 6400, methods: [], entries: [], unpaid: [],
    } })
    if (pathname === '/api/salon/visit-timing') return route.fulfill({ json: emptyVisitTiming })
    if (pathname === '/api/salon/waitlist-performance') return route.fulfill({ json: emptyWaitlistPerformance })
    if (pathname === '/api/salon/walk-in-queue-outcomes') {
      const from = searchParams.get('from')!
      expect(searchParams.get('to')).toBe(today())
      state.periods.push(from)
      if (state.failed) return route.fulfill({ status: 503, json: { title: 'Walk-in outcomes are temporarily unavailable.' } })
      return route.fulfill({ json: from === shiftDate(today(), -6) ? emptyWalkInQueueOutcomes :
        from === shiftDate(today(), -89) ? noMeasuredWait : report })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_WALK_IN_OUTCOMES) return
  await page.evaluate(() => document.fonts.ready)
  const file = `.impeccable/review/walk-in-outcomes-${state}-${page.viewportSize()!.width}`
  await panelOf(page).screenshot({ path: `${file}.png`, animations: 'disabled' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `${file}-context.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`owner compares arrivals and departures at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await page.goto('/app/reports')
    const panel = panelOf(page)
    await expect(panel.locator('.queue-outcome-counts dd')).toHaveText(['14', '8', '4', '2'], { timeout: 15_000 })
    await expect(panel.locator('.queue-outcome-waits strong')).toHaveText(['19,5 min', '28 min'])
    await expect(panel.getByText('5 measured starts')).toBeVisible()
    await expect(panel.getByText('4 measured departures')).toBeVisible()
    expect(state.periods).toContain(shiftDate(today(), -29))
    const table = panel.getByRole('table', { name: 'Arrivals and departures' })
    const cells = (name: RegExp) => table.getByRole('row', { name }).getByRole('cell')
    await expect(cells(/^Saturday/)).toHaveText(['9', '3'])

    const group = panel.getByLabel('Group by')
    const service = panel.getByLabel('Service filter')
    const time = panel.getByLabel('Arrival time')
    await time.selectOption('BeforeNoon')
    await service.selectOption('wash')
    await expect(cells(/^Saturday/)).toHaveText(['6', '2'])
    await expect(table.getByRole('row')).toHaveCount(2)
    await expect(panel.locator('.queue-outcome-counts dd')).toHaveText(['14', '8', '4', '2'])
    await capture(page, 'filtered')

    await service.selectOption('')
    await group.selectOption('service')
    await expect(cells(/^Protective braids/)).toHaveText(['3', '1'])
    await expect(cells(/^Wash and style/)).toHaveText(['6', '2'])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    const panelBox = (await panel.boundingBox())!
    expect(await table.evaluate(node => node.getBoundingClientRect().right)).toBeLessThanOrEqual(panelBox.x + panelBox.width)
    for (const label of ['Left without service', 'Protective braids and scalp treatment']) {
      const fitsCell = await table.getByText(label, { exact: true }).evaluate(cell => {
        const text = document.createRange()
        text.selectNodeContents(cell)
        const range = text.getBoundingClientRect()
        const bounds = cell.getBoundingClientRect()
        return range.right <= bounds.right + 1 && range.left >= bounds.left - 1
      })
      expect(fitsCell).toBe(true)
    }
    await capture(page, 'services')

    await time.selectOption('')
    await group.selectOption('arrivalTime')
    await expect(cells(/^Before 12:00/)).toHaveText(['9', '3'])
    await expect(cells(/^12:00–14:59/)).toHaveText(['3', '1'])
    await expect(cells(/^15:00 onward/)).toHaveText(['2', '0'])
    await service.selectOption('braids')
    await time.selectOption('ThreeOrLater')
    await expect(panel.getByRole('status')).toHaveText('No arrivals match these filters.')
  })
}

test('the report retries reads and follows each date period', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Owner', true)
  await page.goto('/app/reports')
  const panel = panelOf(page)
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable', { timeout: 15_000 })
  await capture(page, 'error')
  state.failed = false
  await panel.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(panel.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect(panel.getByRole('heading', { name: 'No walk-ins joined the queue in this period' })).toBeVisible()
  expect(state.periods).toContain(shiftDate(today(), -6))
  await capture(page, 'empty')
  await page.getByRole('button', { name: 'Last 90 days' }).click()
  await expect(panel.locator('.queue-outcome-waits strong')).toHaveText(['—', '—'])
  await expect(panel.getByText('0 measured starts')).toBeVisible()
  await expect(panel.getByText('0 measured departures')).toBeVisible()
  expect(state.periods).toContain(shiftDate(today(), -89))
  await capture(page, 'no-samples')
})

test('reception cannot open the owner report', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.goto('/app/reports')
  await expect(page.getByText('This page is for salon owners')).toBeVisible({ timeout: 15_000 })
  expect(state.periods).toHaveLength(0)
})
