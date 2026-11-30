import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'

const visit = {
  appointmentId: 'visit-1', reference: 'SS-48291', serviceName: 'Colour treatment', start: '2026-11-18T08:00:00Z',
  serviceValue: 750, collected: 650, productCost: 90, commission: 130, outstanding: 100, remaining: 430,
  products: [{ name: 'Colour tube', sku: 'COLOUR', quantity: 2, unitCost: 45, cost: 90 }],
}

async function fixture(page: Page, role = 'Owner', visitCount = 1) {
  const state = { error: false, ranges: [] as { from: string; to: string }[] }
  await page.route('**/api/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === '/api/salon/dashboard') return route.fulfill({ json: {
      revenue: 1000, completedVisits: 2, todayBookings: 0, totalBookings: 2, pendingToday: 0,
      customerCount: 2, trends: [{ date: '2026-11-18', revenue: 1000, visits: 2 }],
      popularServices: [{ id: 'colour', name: visit.serviceName, visits: 1, revenue: 750 }, { id: 'wash', name: 'Wash and style', visits: 1, revenue: 250 }],
      staffPerformance: [{ id: 'stylist', name: 'Synthetic Stylist', visits: 2, revenue: 1000 }],
      statuses: [{ name: 'Completed', count: 2 }],
    } })
    if (pathname === '/api/salon/collections') return route.fulfill({ json: {
      received: 650, reversed: 0, net: 650, completedValue: 1000, outstanding: 350,
      methods: [{ method: 'Card', received: 650, reversed: 0, net: 650 }],
      entries: [{ id: 'payment', appointmentId: visit.appointmentId, reference: visit.reference, clientName: 'Synthetic Client',
        recordedAt: visit.start, kind: 'Payment', method: 'Card', amount: 650, recordedBy: 'Synthetic Owner' }],
      unpaid: [
        { appointmentId: visit.appointmentId, reference: visit.reference, clientName: 'Synthetic Client', start: visit.start, price: 750, paid: 650, balance: 100 },
        { appointmentId: 'visit-wash', reference: 'SS-79145', clientName: 'Synthetic Client Two', start: visit.start, price: 250, paid: 0, balance: 250 },
      ],
    } })
    if (pathname === '/api/salon/walk-in-queue-outcomes') return route.fulfill({ json: emptyWalkInQueueOutcomes })
    if (pathname === '/api/salon/visit-timing') return route.fulfill({ json: emptyVisitTiming })
    if (pathname === '/api/salon/waitlist-performance') return route.fulfill({ json: emptyWaitlistPerformance })
    if (pathname === '/api/salon/service-margins') {
      state.ranges.push({ from: searchParams.get('from')!, to: searchParams.get('to')! })
      if (state.error) return route.fulfill({ status: 503, json: { title: 'Service margins are temporarily unavailable.' } })
      return route.fulfill({ json: [
        { ...visit, serviceId: 'colour', visitCount, unknownCostVisits: 0 },
        { serviceId: 'wash', serviceName: 'Wash and style', visitCount: 1, unknownCostVisits: 1,
          serviceValue: 250, collected: 0, productCost: null, commission: 0, outstanding: 250, remaining: null },
      ] })
    }
    if (pathname === '/api/salon/service-margins/colour/visits') {
      const offset = Number(searchParams.get('offset'))
      const visits = [visit, ...Array.from({ length: visitCount - 1 }, (_, i) => ({
        ...visit, appointmentId: `extra-visit-${i + 2}`, reference: `SS-TEST-${i + 2}`,
      }))]
      return route.fulfill({ json: { items: visits.slice(offset, offset + 20), count: visitCount, offset, pageSize: 20 } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, name: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/service-margins-${name}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`owner can trace service margins at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await fixture(page)
    await page.goto('/app/reports')
    const panel = page.getByRole('region', { name: 'Service margins' })
    const toggle = panel.getByRole('button', { name: 'View visits for Colour treatment' })
    await toggle.focus()
    await toggle.press('Enter')
    await expect(panel.getByText('SS-48291')).toBeVisible()
    await expect(panel.getByText(/Colour tube \(COLOUR\)/)).toBeVisible()
    await expect(panel.getByText('Products used', { exact: true })).toBeVisible()
    await expect(panel.getByText(/R\s*430/, { exact: false })).toHaveCount(2)
    await expect(panel.getByText('1 with unknown product costs', { exact: false })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Open checkout for SS-48291' })).toHaveAttribute('href', '/app/appointments/visit-1/checkout')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
    await capture(page, String(width))
    await panel.getByRole('button', { name: 'Hide visits for Colour treatment' }).click()
    await expect(panel.getByText('SS-48291')).toHaveCount(0)
  })
}

test('report period changes the dates and a failed margin read can be retried', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.error = true
  await page.goto('/app/reports')
  const panel = page.getByRole('region', { name: 'Service margins' })
  await expect(panel.getByRole('alert')).toContainText('temporarily unavailable')
  await capture(page, 'error-390')
  state.error = false
  await panel.getByRole('button', { name: 'Try again' }).click()
  await expect(panel.getByRole('heading', { name: 'Colour treatment' })).toBeVisible()
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect.poll(() => state.ranges.at(-1)?.from).not.toBe(state.ranges[0].from)
  expect(state.ranges.at(-1)?.to).toBe(state.ranges[0].to)
})

test('receptionists cannot open the owner report', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.goto('/app/reports')
  await expect(page.getByText('This page is for salon owners')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Service margins' })).toHaveCount(0)
  expect(state.ranges).toHaveLength(0)
})

test('keyboard focus returns to completed visits when paging past the first 20', async ({ page }) => {
  await fixture(page, 'Owner', 21)
  await page.goto('/app/reports')
  const panel = page.getByRole('region', { name: 'Service margins' })
  await panel.getByRole('button', { name: 'View visits for Colour treatment' }).click()
  await expect(panel.getByText('1–20 of 21')).toBeVisible()
  await panel.getByRole('button', { name: 'Next' }).press('Enter')
  const heading = panel.getByRole('heading', { name: 'Completed visits' })
  await expect(heading).toBeFocused()
  await expect(panel.getByText('21–21 of 21')).toBeVisible()
  await expect(panel.getByText('SS-TEST-21')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Next' })).toBeDisabled()
  await panel.getByRole('button', { name: 'Previous' }).press('Enter')
  await expect(heading).toBeFocused()
  await expect(panel.getByText('1–20 of 21')).toBeVisible()
})
