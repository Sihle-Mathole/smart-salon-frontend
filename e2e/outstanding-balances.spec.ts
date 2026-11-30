import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type { ReminderState } from '../src/lib/payment-reminders'

const path = '/app/outstanding-balances'
const appointment = {
  id: 'visit-1', source: 'Appointment', clientName: 'Amelia James', reference: 'SS-37081',
  date: '2026-11-14T08:00:00Z', total: 500, paid: 300, balance: 200, hasReminderEmail: true,
}
const sales = [
  appointment,
  { id: 'sale-1', source: 'WalkIn', clientName: 'Walk-in', reference: 'WI-21034',
    date: '2026-11-16T13:00:00Z', total: 320, paid: 0, balance: 320, hasReminderEmail: false },
  { id: 'sale-2', source: 'WalkIn', clientName: 'Naledi Mokoena', reference: 'WI-28741',
    date: '2026-11-17T09:00:00Z', total: 375, paid: 279.50, balance: 95.50, hasReminderEmail: true },
]

async function fixture(page: Page, role = 'Owner', extraSales = 0) {
  const rows = [
    ...structuredClone(sales),
    ...Array.from({ length: extraSales }, (_, i) => ({
      ...sales[2], id: `extra-${i}`, reference: `WI-EXTRA-${i}`,
    })),
  ]
  const state = { settled: false, error: false, requests: 0, loseReminderResponse: false, reminderRequests: [] as string[] }
  const recipient = 'amelia.james-with-a-long-email@example.test'
  const history: { id: string; requestedBy: string; requestedAt: string; state: ReminderState; sentBalance: number; skipReason: null }[] = []
  await page.route('**/api/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Nandi Daniels',
      role, salonName: 'Lumière Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === '/api/salon/outstanding-balances') {
      state.requests++
      if (state.error) return route.fulfill({ status: 503, json: { title: 'Outstanding balances are temporarily unavailable.' } })
      const term = searchParams.get('search')?.toLowerCase() ?? ''
      const source = searchParams.get('source')
      const offset = Number(searchParams.get('offset'))
      const matches = rows.filter(row => row.balance > 0 && (!source || row.source === source)
        && (row.clientName.toLowerCase().includes(term) || row.reference.toLowerCase().includes(term)))
      return route.fulfill({ json: {
        items: matches.slice(offset, offset + 25).map(row => ({ ...row,
          lastReminderState: row.id === appointment.id ? history[0]?.state ?? null : null })),
        count: matches.length,
        totalDue: matches.reduce((sum, row) => sum + row.balance, 0), offset, pageSize: 25,
      } })
    }
    if (pathname === '/api/salon/outstanding-balances/Appointment/visit-1/reminders') {
      if (route.request().method() === 'POST') {
        const input = route.request().postDataJSON()
        expect(input.recipient).toBe(recipient)
        state.reminderRequests.push(input.requestId)
        if (!history.some(item => item.id === input.requestId)) history.unshift({
          id: input.requestId, requestedBy: 'Nandi Daniels', requestedAt: '2026-11-19T07:00:00Z',
          state: 'Accepted', sentBalance: 180, skipReason: null,
        })
        if (state.loseReminderResponse) {
          state.loseReminderResponse = false
          return route.fulfill({ status: 503, json: { title: 'Connection lost while confirming the reminder.' } })
        }
        return route.fulfill({ json: history[0] })
      }
      return route.fulfill({ json: {
        draft: { recipient, subject: 'Payment reminder', balance: 200,
          body: 'Hi Amelia James,\n\nOur records show R 200 remaining on your R 500 appointment with Lumière Studio on 14 November 2026.\n\nSale reference SS-37081\n\nIf you have already paid or have a question about the balance, please contact Lumière Studio so we can check our records.' },
        history,
      } })
    }
    if (pathname.startsWith('/api/salon/appointments/visit-1/checkout')) {
      if (route.request().method() === 'POST') {
        expect(route.request().postDataJSON().amount).toBe(200)
        state.settled = true
        Object.assign(rows[0], { paid: 500, balance: 0 })
      }
      return route.fulfill({ json: {
        ...rows[0], appointmentId: appointment.id, price: 500, serviceName: 'Wash and style',
        staffName: 'Eden', start: appointment.date, end: '2026-11-14T09:00:00Z',
        appointmentStatus: 'Completed', paymentStatus: state.settled ? 'Paid' : 'Partially paid',
        canPay: !state.settled, payments: [], retail: [],
      } })
    }
    if (pathname === '/api/salon/walk-in-sales/sale-1') {
      return route.fulfill({ json: {
        ...rows[1], recordedAt: rows[1].date, recordedBy: 'Nandi', status: 'Unpaid', payments: [],
        basket: { id: 'sale-1', status: 'Awaiting payment', total: 320, lines: [], recordedAt: rows[1].date, recordedBy: 'Nandi' },
      } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: 'list' | 'error' | 'reminder' | 'reminder-error' | 'reminder-history') {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => { window.scrollTo(0, 0) })
  await page.screenshot({ path: `.impeccable/review/outstanding-balances-${state}-${page.viewportSize()!.width}.png`,
    animations: 'disabled', fullPage: true })
}

for (const width of [320, 390, 768, 1440]) {
  test(`balances can be scanned and opened at ${width}px`, async ({ page }) => {
    await fixture(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto(path)
    const list = page.getByRole('region', { name: 'Balances to collect' }).getByRole('list')
    await expect(list.getByRole('heading')).toHaveText(['Amelia James', 'Walk-in', 'Naledi Mokoena'])
    await expect(page.getByRole('status')).toContainText('3 open balances')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'list')
    await page.getByRole('button', { name: 'Send reminder for Amelia James, SS-37081' }).click()
    const preview = page.getByRole('region', { name: 'Payment reminder' })
    await expect(preview.getByText('amelia.james-with-a-long-email@example.test')).toBeVisible()
    await expect(preview.getByText(/R 200 remaining/)).toBeVisible()
    await expect(preview.getByRole('heading', { name: 'Payment reminder' })).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'reminder')
    await page.getByRole('button', { name: 'Hide reminder for Amelia James, SS-37081' }).click()
    const walkIn = page.getByRole('listitem').filter({ hasText: 'WI-21034' })
    await expect(walkIn.getByText('No email on file')).toBeVisible()
    await expect(walkIn.getByRole('button', { name: /Send reminder/ })).toHaveCount(0)
    await page.getByRole('link', { name: 'Open checkout for Walk-in, WI-21034' }).click()
    await expect(page.getByRole('heading', { name: 'Product checkout.' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to outstanding balances' }).click()
    await expect(page.getByRole('link', { name: 'Open checkout for Amelia James, SS-37081' })).toBeVisible()
  })
}

test('a lost reminder response can be retried without adding a second email', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto(path)
  await page.getByRole('button', { name: 'Send reminder for Amelia James, SS-37081' }).click()
  state.loseReminderResponse = true
  await page.getByRole('button', { name: 'Send email', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Connection lost')
  await expect(page.getByText('Delivery status is unconfirmed.')).toBeVisible()
  await page.getByRole('button', { name: 'Hide reminder for Amelia James, SS-37081' }).click()
  await page.getByRole('button', { name: 'Send reminder for Amelia James, SS-37081' }).click()
  await expect(page.getByRole('button', { name: 'Send email', exact: true })).toHaveCount(0)
  const panel = page.getByRole('region', { name: 'Payment reminder' })
  const retry = panel.getByRole('button', { name: 'Retry reminder request' })
  await expect(retry).toBeVisible()
  await expect(panel.getByText('Accepted by email service')).toBeVisible()
  await capture(page, 'reminder-error')
  await retry.click()
  await expect(panel.getByText('Reminder request recorded. See its delivery status below.')).toBeVisible()
  await expect(panel.getByText('Accepted by email service')).toBeVisible()
  await expect(panel.getByText(/R\s180 in the email/)).toBeVisible()
  await expect(panel.getByText(/Nandi Daniels/)).toBeVisible()
  expect(state.reminderRequests).toHaveLength(2)
  expect(state.reminderRequests[0]).toBe(state.reminderRequests[1])
  await capture(page, 'reminder-history')
})

test('receptionist filters and settles an appointment, then returns to the same search', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/app')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Outstanding balances' }).click()
  await page.getByLabel('Client or reference').fill('amelia')
  await page.getByLabel('Sale type').selectOption('Appointment')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByRole('status')).toContainText('1 open balance')
  await expect(page.getByRole('heading', { name: 'Walk-in', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Open checkout for Amelia James, SS-37081' }).click()
  await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Balance settled' })).toBeVisible()
  expect(state.settled).toBe(true)
  await page.getByRole('link', { name: 'Back to outstanding balances' }).click()
  await expect(page.getByRole('heading', { name: 'No matching balances' })).toBeVisible()
  await expect(page.getByLabel('Client or reference')).toHaveValue('amelia')
  await expect(page.getByLabel('Sale type')).toHaveValue('Appointment')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByRole('status')).toContainText('2 open balances')
})

test('page recovers from a request error and keeps the total when paginating', async ({ page }) => {
  const state = await fixture(page, 'Owner', 25)
  state.error = true
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto(path)
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  await capture(page, 'error')
  state.error = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('status')).toContainText('28 open balances')
  await expect(page.getByText('1–25 of 28')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('26–28 of 28')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('28 open balances')
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
})

test('stylist cannot access the list by navigation or direct link', async ({ page }) => {
  const state = await fixture(page, 'Stylist')
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'This page is for owners and receptionists' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Outstanding balances' })).toHaveCount(0)
  expect(state.requests).toBe(0)
})
