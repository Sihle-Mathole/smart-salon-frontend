import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { emptyWaitlistPerformance } from './fixtures/waitlist-performance'
import { emptyVisitTiming } from './fixtures/visit-timing'
import { emptyWalkInQueueOutcomes } from './fixtures/walk-in-queue-outcomes'

const now = new Date().toISOString()
const visit = { appointmentId: 'visit-1', reference: 'SS-SYNTHETIC', clientName: 'Fictional Checkout Client', serviceName: 'Wash and style', staffName: 'Synthetic Stylist', start: new Date(Date.now() - 3 * 3600000).toISOString(), end: new Date(Date.now() - 2 * 3600000).toISOString(), appointmentStatus: 'Completed', price: 250, paid: 0, balance: 250, paymentStatus: 'Unpaid', canComplete: false, canPay: true, payments: [] as Record<string, unknown>[] }
async function capture(page: Page, name: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/checkout-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function fixture(page: Page, options: { role?: string; failRead?: boolean; failPay?: boolean; failAfterCommit?: boolean; awaiting?: boolean; closed?: boolean; noEmail?: boolean; long?: boolean } = {}) {
  const state = { data: structuredClone(visit), failedRead: options.failRead ?? false, failPay: options.failPay ?? false, failAfterCommit: options.failAfterCommit ?? false, requests: [] as string[], emails: 0 }
  if (options.awaiting) Object.assign(state.data, { appointmentStatus: 'Confirmed', canComplete: true, canPay: false })
  if (options.closed) Object.assign(state.data, { appointmentStatus: 'Cancelled', canPay: false })
  if (options.long) { state.data.clientName = 'LongClientWithoutSpaces'.repeat(5); state.data.serviceName = 'LongServiceWithoutSpaces'.repeat(5) }
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
    if (path === '/api/salon/appointments/visit-1/checkout') {
      if (state.failedRead) return route.fulfill({ status: 503, json: { title: 'Checkout unavailable. Try again.' } })
      return route.fulfill({ json: state.data })
    }
    if (path.endsWith('/complete')) { Object.assign(state.data, { appointmentStatus: 'Completed', canComplete: false, canPay: true }); return route.fulfill({ json: state.data }) }
    if (path.endsWith('/payments')) {
      const input = request.postDataJSON(); state.requests.push(input.requestId)
      if (state.data.payments.some(p => p.requestId === input.requestId)) return route.fulfill({ json: state.data })
      if (state.failPay) { state.failPay = false; return route.fulfill({ status: 503, json: { title: 'Connection lost. Retry the same payment.' } }) }
      const payment = { id: 'payment-' + (state.data.payments.length + 1), requestId: input.requestId, kind: 'Payment', amount: input.amount, method: input.method, reversesId: null, recordedBy: 'Synthetic Receptionist', note: input.note, recordedAt: now, receiptNumber: 'RC-SYNTHETIC', reversed: false, receiptEmail: options.noEmail ? null : 'client@example.test', emailStatus: 'Not requested' }
      state.data.payments.push(payment); state.data.paid += input.amount; state.data.balance = 250 - state.data.paid; state.data.canPay = state.data.balance > 0; state.data.paymentStatus = state.data.balance === 0 ? 'Paid' : 'Partially paid'
      if (state.failAfterCommit) { state.failAfterCommit = false; return route.fulfill({ status: 503, json: { title: 'Response lost after recording. Review history and retry unchanged.' } }) }
      return route.fulfill({ json: state.data })
    }
    if (path.endsWith('/reverse')) {
      const input = request.postDataJSON(), id = path.split('/').at(-2); const payment = state.data.payments.find(p => p.id === id)!
      payment.reversed = true; state.data.payments.push({ ...payment, id: 'correction-1', kind: 'Reversal', reversesId: id, note: input.reason, reversed: false }); state.data.paid -= Number(payment.amount); state.data.balance = 250 - state.data.paid; state.data.canPay = true; state.data.paymentStatus = state.data.paid ? 'Partially paid' : 'Unpaid'; return route.fulfill({ json: state.data })
    }
    if (path.endsWith('/email')) { state.emails++; const id = path.split('/').at(-2); state.data.payments.find(p => p.id === id)!.emailStatus = 'Queued'; return route.fulfill({ json: state.data }) }
    if (path.endsWith('/receipt')) return route.fulfill({ json: { fileName: 'RC-SYNTHETIC.html', html: '<!doctype html><html lang="en"><meta charset="utf-8"><h1>Payment receipt</h1><p>RC-SYNTHETIC</p></html>' } })
    if (path === '/api/salon/collections') return route.fulfill({ json: { received: 100, reversed: 0, net: 100, completedValue: 250, outstanding: 150, methods: [{ method: 'Cash', received: 100, reversed: 0, net: 100 }, { method: 'Card', received: 0, reversed: 0, net: 0 }, { method: 'Eft', received: 0, reversed: 0, net: 0 }], entries: [{ id: 'payment-1', appointmentId: 'visit-1', reference: 'SS-SYNTHETIC', clientName: 'Fictional Checkout Client', recordedAt: now, kind: 'Payment', method: 'Cash', amount: 100, recordedBy: 'Synthetic Receptionist' }], unpaid: [{ appointmentId: 'visit-1', reference: 'SS-SYNTHETIC', clientName: 'Fictional Checkout Client', start: now, price: 250, paid: 100, balance: 150 }] } })
    if (path === '/api/salon/dashboard') return route.fulfill({ json: { revenue: 250, completedVisits: 1, totalBookings: 1, todayBookings: 1, pendingToday: 0, customerCount: 1, trends: [{ date: now.slice(0, 10), revenue: 250, visits: 1 }], popularServices: [{ id: 'service-1', name: 'Wash and style', visits: 1, revenue: 250 }], statuses: [{ name: 'Completed', count: 1 }], staffPerformance: [{ id: 'staff-1', name: 'Synthetic Stylist', visits: 1, revenue: 250 }] } })
    if (path === '/api/salon/appointments') return route.fulfill({ json: [{ id: 'visit-1', ...visit, status: 'Completed', customerName: visit.clientName }] })
    if (path === '/api/salon/walk-in-queue-outcomes') return route.fulfill({ json: emptyWalkInQueueOutcomes })
    if (path === '/api/salon/visit-timing') return route.fulfill({ json: emptyVisitTiming })
    if (path === '/api/salon/waitlist-performance') return route.fulfill({ json: emptyWaitlistPerformance })
    if (['/api/salon/staff', '/api/salon/service-margins', '/api/salon/rebooking-performance'].includes(path)) return route.fulfill({ json: [] })
    throw new Error(`Unexpected checkout request ${request.method()} ${path}`)
  })
  return state
}

test('checkout records partial payments, settles and downloads or queues receipts across sizes', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
    await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'unpaid')
    await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByLabel('Payment method').selectOption('Card'); await page.getByRole('button', { name: 'Record payment', exact: true }).click()
    await expect(page.getByText('Partially paid', { exact: true })).toBeVisible(); expect(state.data.balance).toBe(150); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'partial')
    const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download receipt' }).click(); expect((await download).suggestedFilename()).toBe('RC-SYNTHETIC.html')
    await page.getByRole('button', { name: 'Email receipt', exact: true }).click(); await expect(page.getByRole('button', { name: 'Receipt email queued' })).toBeDisabled(); expect(state.emails).toBe(1)
    await page.getByLabel('Amount received (ZAR)').fill('150'); await page.getByRole('button', { name: 'Record payment', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Balance settled' })).toBeVisible(); expect(state.data.balance).toBe(0)
    if ([390, 1440].includes(width)) await capture(page, 'paid')
    await fits(page)
  }
})
test('lost response after a committed payment keeps the same draft and request ID', async ({ page }) => {
  const state = await fixture(page, { failAfterCommit: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
  await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Response lost'); await expect(page.getByText('Partially paid', { exact: true })).toBeVisible(); await expect(page.getByLabel('Amount received (ZAR)')).toHaveValue('100')
  await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Payment recorded'); expect(state.requests[0]).toBe(state.requests[1]); expect(state.data.payments).toHaveLength(1); expect(state.data.balance).toBe(150)
})
test('owner can inspect and reverse a mistaken record while preserving its history', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
    await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await page.getByRole('button', { name: 'Correct this record' }).click()
    await page.getByLabel('Correction reason').fill('Incorrect payment method recorded'); await fits(page); await capture(page, 'correction')
    await page.getByRole('button', { name: 'Reverse payment record', exact: true }).click(); await expect(page.getByRole('status')).toContainText('reversed')
    expect(state.data.payments).toHaveLength(2); expect(state.data.balance).toBe(250); await expect(page.getByRole('heading', { name: /Record reversal/ })).toBeVisible(); await capture(page, 'reversed'); await fits(page)
  }
})
test('read and payment failures recover, keeping the same request ID for a retry', async ({ page }) => {
  const state = await fixture(page, { failRead: true, failPay: true, role: 'Receptionist' }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
  await expect(page.getByRole('alert')).toContainText('Checkout unavailable'); await capture(page, 'read-error'); state.failedRead = false; await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('Connection lost'); await expect(page.getByText('Retrying the same payment will not create a duplicate record.', { exact: false })).toBeVisible(); await capture(page, 'payment-error')
  await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByText('Partially paid', { exact: true })).toBeVisible(); expect(state.requests[0]).toBe(state.requests[1]); expect(state.data.payments).toHaveLength(1)
  await expect(page.getByRole('button', { name: 'Correct this record' })).toHaveCount(0); await fits(page)
})
test('completion, cancelled visits, missing email, long content and stylist denial remain clear', async ({ page }) => {
  await fixture(page, { awaiting: true, noEmail: true, long: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
  await expect(page.getByRole('button', { name: 'Complete appointment', exact: true })).toBeVisible(); await capture(page, 'complete'); await fits(page)
  await page.getByRole('button', { name: 'Complete appointment', exact: true }).click(); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByText('No email was supplied for this booking.', { exact: false })).toBeVisible()
  await page.unrouteAll(); await fixture(page, { closed: true }); await page.goto('/app/appointments/visit-1/checkout'); await expect(page.getByText('Payment recording is unavailable for cancelled or no-show appointments.')).toBeVisible(); await capture(page, 'closed')
  await page.unrouteAll(); await fixture(page, { role: 'Stylist' }); await page.goto('/app/appointments/visit-1/checkout'); await expect(page.getByRole('heading', { name: 'This page is for salon owners' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toHaveCount(0)
})
test('owner report distinguishes collections and outstanding balances and links to checkout', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/reports')
    await expect(page.getByRole('heading', { name: 'Payment collections', exact: true })).toBeVisible(); await expect(page.getByText('Net collections', { exact: true })).toBeVisible(); await expect(page.getByText('Outstanding on these visits', { exact: true })).toBeVisible()
    await capture(page, 'report'); await fits(page); await page.getByRole('link', { name: 'Open checkout', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toBeVisible()
  }
})
test('appointment details exposes checkout to the front desk and hides it from stylists', async ({ page }) => {
  await fixture(page, { role: 'Receptionist' }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/appointments')
  await page.getByRole('button', { name: "Manage Fictional Checkout Client's appointment" }).click(); await page.getByRole('link', { name: 'Open checkout', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toBeVisible()
  await page.unrouteAll(); await fixture(page, { role: 'Stylist' }); await page.goto('/app/appointments'); await page.getByRole('button', { name: "Manage Fictional Checkout Client's appointment" }).click(); await expect(page.getByRole('link', { name: 'Open checkout', exact: true })).toHaveCount(0)
})
