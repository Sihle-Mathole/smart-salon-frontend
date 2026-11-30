import { expect, test, type Page } from '@playwright/test'
import { money } from '../src/lib/format'

const date = '2026-11-23'
const path = '/api/salon/closing-review'
const visit = {
  id: 'visit-1', customerName: 'Synthetic Client With A Long Appointment Name', serviceName: 'Wash and style',
  start: date + 'T09:00:00+02:00', end: date + 'T10:00:00+02:00', reference: 'SS-VISIT',
  staffName: 'Synthetic Stylist', staffId: 'stylist-1', serviceId: 'wash', price: 250, status: 'Confirmed',
}
const sale = {
  id: 'sale-1', source: 'WalkIn', reference: 'SS-SALE', clientName: 'Walk-in client', balance: 80.75,
}
const checkout = {
  appointmentId: 'visit-2', reference: 'SS-PAID-VISIT', clientName: 'Synthetic Checkout Client',
  serviceName: visit.serviceName, staffName: visit.staffName, start: visit.start, end: visit.end,
  appointmentStatus: 'Completed', price: 250, total: 250, paid: 100, balance: 150, paymentStatus: 'Part paid',
  canComplete: false, canPay: true, canAddProducts: false, payments: [], retail: [], retailTotal: 0,
}

async function fixture(page: Page, role = 'Receptionist', appointmentBalance = false) {
  await page.clock.setFixedTime(new Date(date + 'T17:00:00+02:00'))
  const state = { outcome: appointmentBalance ? 'Completed' : 'Confirmed', cashUp: 'Not started', fail: false, reads: 0 }
  let bill = { ...checkout }
  const totals = {
    openingFloat: 0, cashIn: 0, cashOut: 0, payments: [],
    methods: ['Cash', 'Card', 'Eft'].map(method => ({
      method, received: 0, reversed: 0, expected: 0, counted: null, difference: null,
    })),
  }
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio',
    } })
    if (pathname === path) {
      state.reads++
      if (state.fail) return route.fulfill({ status: 503, json: { title: 'Today’s checklist is unavailable.' } })
      const balances = !appointmentBalance ? [sale] : bill.balance ? [{
        id: bill.appointmentId, source: 'Appointment', reference: bill.reference, clientName: bill.clientName, balance: bill.balance,
      }] : []
      return route.fulfill({ json: {
        date, appointments: state.outcome === 'Confirmed' ? [visit] : [], balances,
        totalDue: balances.reduce((total, row) => total + row.balance, 0), cashUpState: state.cashUp,
      } })
    }
    if (pathname === '/api/salon/dashboard') return route.fulfill({ json: {
      revenue: 0, completedVisits: 0, todayBookings: 1, pendingToday: 0, customerCount: 1, trends: [],
      popularServices: [], staffPerformance: [], statuses: [], totalBookings: 1,
    } })
    if (pathname === '/api/salon/products/low-stock') return route.fulfill({ json: { items: [], hasMore: false } })
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: [{ ...visit, status: state.outcome }] })
    if (pathname === '/api/salon/appointments/visit-1/status') {
      state.outcome = request.postDataJSON().status
      return route.fulfill({ status: 204 })
    }
    if (pathname === '/api/salon/appointments/visit-2/checkout/payments') {
      bill = { ...bill, balance: 0, paid: 250, canPay: false, paymentStatus: 'Paid' }
      return route.fulfill({ json: bill })
    }
    if (pathname === '/api/salon/appointments/visit-2/checkout') return route.fulfill({ json: bill })
    if (pathname === '/api/salon/walk-in-sales/sale-1') return route.fulfill({ json: {
      ...sale, status: 'Unpaid', recordedAt: visit.end, recordedBy: 'Synthetic Staff',
      total: 80.75, paid: 0, payments: [], basket: { id: 'basket', lines: [], total: 80.75 },
    } })
    const cashUp = '/api/salon/cash-up/' + date
    if (pathname === cashUp + '/open') state.cashUp = 'Open'
    if (pathname === cashUp + '/close') state.cashUp = 'Closed'
    if (pathname.startsWith(cashUp)) return route.fulfill({ json: {
      date, state: state.cashUp, version: state.cashUp === 'Open' ? 1 : 2, totals, history: [],
    } })
    return route.fulfill({ json: [] })
  })
  return state
}

test('appointment checkout returns to an updated checklist after settling the balance', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 })
  await fixture(page, 'Owner', true)
  await page.goto('/app/closing-review')
  await page.getByRole('link', { name: /Open checkout for Synthetic Checkout Client/ }).click()
  await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toBeVisible()
  await expect(page.getByLabel('Amount received (ZAR)')).toHaveValue('150.00')
  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByRole('heading', { name: 'Balance settled' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to checklist' }).click()
  await expect(page.getByText('No outstanding payments today')).toBeVisible()
  await capture(page, 'settled', 390)
})

async function capture(page: Page, name: string, width: number) {
  if (!process.env.CAPTURE_CLOSING_REVIEW) return
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({ path: `.impeccable/review/closing-${name}-${width}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`front desk follows the checklist and sees current records at ${width}px`, async ({ page, browserName }) => {
    const state = await fixture(page, width === 1440 ? 'Owner' : 'Receptionist')
    await page.setViewportSize({ width, height: 820 })
    await page.goto('/app')
    await page.getByRole('link', { name: 'Review today' }).click()
    const heading = page.getByRole('heading', { name: 'End-of-day checklist' })
    await expect(heading).toBeFocused()
    await expect(page.getByText('1 to review')).toBeVisible()
    await expect(page.getByText(`${money(80.75)} outstanding`)).toBeVisible()
    await expect(page.getByText('Cash-up not started')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'pending', width)

    const review = page.getByRole('link', { name: /Review visit for/ })
    if (width === 320) {
      // WebKit defaults to skipping links in its tab order unless full keyboard navigation is enabled.
      if (browserName === 'webkit') await review.focus()
      else await page.keyboard.press('Tab')
      await expect(review).toBeFocused()
      await capture(page, 'focus', width)
      await page.keyboard.press('Enter')
    } else {
      await review.click()
    }
    const detail = page.getByRole('dialog', { name: 'Appointment details' })
    await expect(detail.getByRole('button', { name: 'Update status' })).toBeDisabled()
    await detail.getByLabel('Appointment status').selectOption('NoShow')
    await detail.getByRole('button', { name: 'Update status' }).click()
    await expect(detail.getByText('The diary has been updated.')).toBeVisible()
    await detail.getByRole('button', { name: 'Close dialog' }).click()
    await expect(page.getByText('All ended visits reviewed')).toBeVisible()
    expect(state.outcome).toBe('NoShow')

    await page.getByRole('link', { name: /Open checkout for Walk-in/ }).click()
    await expect(page.getByRole('heading', { name: 'Product checkout.' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to checklist' }).click()
    await page.getByRole('link', { name: 'Start cash-up' }).click()
    await expect(page.getByLabel('Cash-up date (SAST)')).toHaveValue(date)
    await page.getByRole('button', { name: 'Start cash-up', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Count and close' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to checklist' }).click()
    await expect(page.getByRole('link', { name: 'Continue cash-up' })).toBeVisible()
    await page.getByRole('link', { name: 'Continue cash-up' }).click()
    await page.getByLabel('Counted cash (ZAR)').fill('0')
    await page.getByLabel('Confirmed card (ZAR)').fill('0')
    await page.getByLabel('Confirmed EFT (ZAR)').fill('0')
    await page.getByRole('button', { name: 'Close day', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Saved closing totals' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to checklist' }).click()
    await expect(page.getByText('Cash-up closed')).toBeVisible()
    await expect(page.getByText(`${money(sale.balance)} outstanding`)).toBeVisible()
    await capture(page, 'closed', width)
  })
}

test('read failures can be retried and stylists cannot request the checklist', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 })
  const state = await fixture(page)
  state.fail = true
  await page.goto('/app/closing-review')
  await expect(page.getByRole('alert')).toContainText('Today’s checklist is unavailable.')
  await capture(page, 'error', 390)
  state.fail = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('1 to review')).toBeVisible()
  await page.unrouteAll()
  const stylist = await fixture(page, 'Stylist')
  await page.goto('/app/closing-review')
  await expect(page.getByRole('heading', { name: 'This page is for owners and receptionists' })).toBeVisible()
  expect(stylist.reads).toBe(0)
})
