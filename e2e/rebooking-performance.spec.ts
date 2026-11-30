import { mkdir } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'

const report = '/api/salon/rebooking-performance'
const serviceName = 'Colour treatment'

async function fixture(page: Page, role = 'Owner', bookingCount = 4) {
  const end = today()
  const appointmentDay = shiftDate(end, 2)
  const rangeRequests: string[] = []
  const state = { error: false, rangeRequests }
  const statuses = ['Completed', 'Confirmed', 'Cancelled', 'NoShow']
  const bookings = Array.from({ length: bookingCount }, (_, index) => ({
    appointmentId: `appointment-${index + 1}`, reference: `SS-RETURN-${index + 1}`,
    clientName: ['Synthetic Client', 'Second Client', 'Third Client', 'Fourth Client'][index] ?? `Client ${index + 1}`,
    contactedAt: `${shiftDate(end, -22)}T09:00:00+02:00`,
    bookedAt: `${shiftDate(end, -20)}T09:00:00+02:00`,
    start: `${index === 1 ? appointmentDay : shiftDate(end, -17)}T11:00:00+02:00`,
    status: statuses[index % statuses.length],
  }))
  await page.route('**/api/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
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
    if (pathname === '/api/salon/waitlist-performance') return route.fulfill({ json: emptyWaitlistPerformance })
    if (pathname === report) {
      const from = searchParams.get('from')!
      state.rangeRequests.push(from)
      if (state.error) return route.fulfill({ status: 503, json: { title: 'Rebooking performance is temporarily unavailable.' } })
      const recent = { serviceId: 'colour', serviceName, windowOpen: true, contacted: 2, rebooked: 0, returned: 0 }
      if (from > shiftDate(end, -22)) return route.fulfill({ json: [recent] })
      return route.fulfill({ json: [
        { ...recent, windowOpen: false, contacted: bookingCount + 3,
          rebooked: bookingCount, returned: bookings.filter(booking => booking.status === 'Completed').length },
        recent,
      ] })
    }
    if (pathname === report + '/colour/bookings') {
      expect(searchParams.get('windowOpen')).toBe('false')
      const offset = Number(searchParams.get('offset'))
      return route.fulfill({ json: { items: bookings.slice(offset, offset + 20), hasMore: offset + 20 < bookings.length } })
    }
    return route.fulfill({ json: [] })
  })
  return { state, appointmentDay }
}

async function capture(panel: Locator, name: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await panel.screenshot({ path: `.impeccable/review/rebooking-performance-${name}.png`, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`owner can trace rebooking outcomes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const { appointmentDay } = await fixture(page)
    await page.goto('/app/reports')
    const panel = page.getByRole('region', { name: 'Rebooking performance' })
    await page.getByRole('button', { name: 'Last 7 days' }).click()
    await expect(panel.getByRole('button', { name: 'Window open' })).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.getByRole('button', { name: 'View bookings', exact: false })).toHaveCount(0)
    if (width === 390) await capture(panel, 'open-390')
    await page.getByRole('button', { name: 'Last 30 days' }).click()
    await expect(panel.getByRole('button', { name: 'Window closed' })).toHaveAttribute('aria-pressed', 'true')
    const open = panel.getByRole('button', { name: `View bookings for ${serviceName}` })
    if (width === 390 || width === 1440) {
      await open.waitFor()
      await mkdir('.impeccable/review', { recursive: true })
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({
        path: `.impeccable/review/rebooking-performance-context-${width}.png`,
        fullPage: width === 390,
        animations: 'disabled',
      })
    }
    await open.focus()
    await open.press('Enter')
    await expect(panel.getByText('Completed', { exact: true })).toBeVisible()
    await expect(panel.getByText('Confirmed', { exact: true })).toBeVisible()
    await expect(panel.getByText('Cancelled', { exact: true })).toBeVisible()
    await expect(panel.getByText('No-show', { exact: true })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'View appointment SS-RETURN-2 for Second Client' }))
      .toHaveAttribute('href', `/app/appointments?date=${appointmentDay}&appointment=appointment-2`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(panel, String(width))
    await panel.getByRole('button', { name: 'Window open' }).click()
    await expect(panel.getByRole('heading', { name: 'Return appointments' })).toHaveCount(0)
  })
}

test('the report retries failed reads and keeps focus when paging return appointments', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const { state } = await fixture(page, 'Owner', 21)
  state.error = true
  await page.goto('/app/reports')
  const panel = page.getByRole('region', { name: 'Rebooking performance' })
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable')
  await capture(panel, 'error-390')
  state.error = false
  await panel.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect(panel.getByRole('button', { name: 'Window open' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Last 30 days' }).click()
  await panel.getByRole('button', { name: `View bookings for ${serviceName}` }).click()
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByRole('heading', { name: 'Return appointments' })).toBeFocused()
  await expect(panel.getByText('Page 2')).toBeVisible()
  await expect(panel.getByRole('link', { name: 'View appointment SS-RETURN-21 for Client 21' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Next' })).toBeDisabled()
})

test('receptionists cannot load the rebooking report', async ({ page }) => {
  const { state } = await fixture(page, 'Receptionist')
  await page.goto('/app/reports')
  await expect(page.getByText('This page is for salon owners')).toBeVisible()
  expect(state.rangeRequests).toHaveLength(0)
})
