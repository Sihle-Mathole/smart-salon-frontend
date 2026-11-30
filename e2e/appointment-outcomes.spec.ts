import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import type { Appointment, Status } from '../src/lib/types'

const path = '/api/salon/appointments/needs-outcome'
const location = '/app/appointments?view=needs-outcome'
const firstDate = shiftDate(today(), -5)
const secondDate = shiftDate(today(), -2)

function appointment(id: string, customerName: string, date: string, status: Status): Appointment {
  return {
    id, reference: `SS-${id}`, customerName, mobile: '0820000001', serviceName: 'Colour treatment', serviceId: 'colour',
    staffId: 'stylist', staffName: 'Ava Nkosi', staffColor: '#245849', price: 650, status,
    start: `${date}T14:00:00+02:00`, end: `${date}T15:00:00+02:00`,
  }
}

async function fixture(page: Page, role = 'Owner') {
  const first = appointment('1', 'Zinhle Naidoo', firstDate, 'Confirmed')
  const second = appointment('2', 'Mia Dlamini', secondDate, 'Pending')
  const third = appointment('3', 'Lerato Mokoena', secondDate, 'Confirmed')
  const state = {
    first, second, third, withMore: false, failNext: false, requests: [] as URLSearchParams[],
    saved: [] as { status: Status; productUsage?: unknown }[],
  }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === path) {
      state.requests.push(searchParams)
      if (searchParams.has('afterId')) {
        expect(searchParams.get('afterId')).toBe(second.id)
        expect(searchParams.get('afterEnd')).toBe(second.end)
        if (state.failNext) return route.fulfill({ status: 503, json: { title: 'Unable to load more appointments.' } })
        return route.fulfill({ json: { items: [third], next: null } })
      }
      return route.fulfill({ json: {
        items: [first, second].filter(row => row.status === 'Confirmed' || row.status === 'Pending'),
        next: state.withMore ? { id: second.id, end: second.end } : null,
      } })
    }
    if (pathname === '/api/salon/appointments/1/status') {
      expect(request.method()).toBe('PUT')
      const input = request.postDataJSON()
      first.status = input.status
      state.saved.push(input)
      return route.fulfill({ status: 204 })
    }
    if (pathname === '/api/salon/appointments/1/product-usage') return route.fulfill({ json: [] })
    if (pathname === '/api/salon/appointments/1/checkout') return route.fulfill({ json: {
      appointmentId: first.id, reference: first.reference, clientName: first.customerName, serviceName: first.serviceName,
      staffName: first.staffName, start: first.start, end: first.end, appointmentStatus: first.status, price: first.price,
      balance: first.price, paid: 0, total: first.price, payments: [], retail: [], canPay: true,
    } })
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_APPOINTMENT_OUTCOMES) return
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({
    path: `.impeccable/review/appointment-outcomes-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled',
  })
}

for (const width of [320, 390, 768, 1440]) {
  test(`front desk can resolve an older visit and continue to checkout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 390 ? 'Receptionist' : 'Owner')
    await page.goto('/app/appointments')
    await expect(page.getByLabel('Diary date')).toBeVisible()
    await page.getByRole('button', { name: 'Needs outcome' }).click()
    await expect(page.getByLabel('Diary date')).toHaveCount(0)
    const panel = page.getByRole('region', { name: 'Appointments that need an outcome' })
    const rows = panel.getByRole('row').filter({ has: page.getByRole('button', { name: /Review .* appointment/ }) })
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText(state.first.customerName)
    await expect(rows.first()).toContainText('15:00')
    await expect(rows.first()).toContainText('Ava Nkosi')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    const tableWidth = await panel.locator('.table-scroll').evaluate(table => table.scrollWidth - table.clientWidth)
    expect(tableWidth).toBeLessThanOrEqual(1)
    await capture(page, 'worklist')

    await panel.getByRole('button', { name: /Review Zinhle/ }).press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Appointment details' })
    await expect(dialog.getByRole('button', { name: 'Update status' })).toBeDisabled()
    await dialog.getByLabel('Appointment status').selectOption('Completed')
    await dialog.getByRole('button', { name: 'Complete appointment' }).click()
    await expect(dialog.getByText('Completed', { exact: true })).toBeVisible()
    await expect(page.locator('.appointment-outcomes tbody tr')).toHaveCount(1)
    expect(state.saved).toEqual([{ status: 'Completed', productUsage: [] }])
    if (width === 390) await capture(page, 'completed')
    await dialog.getByRole('link', { name: 'Open checkout' }).click()
    await expect(page.getByRole('heading', { name: 'Appointment checkout.' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to Needs outcome' }).click()
    await expect(page).toHaveURL(/view=needs-outcome/)
    await expect(rows).toHaveCount(1)
  })
}

test('a no-show drops from the worklist and a failed next page can be retried', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.withMore = true
  await page.goto(location)
  await page.getByRole('button', { name: /Review Zinhle/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Appointment status').selectOption('NoShow')
  await dialog.getByRole('button', { name: 'Update status' }).click()
  await expect(dialog.getByText('No-show', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Close dialog' }).click()
  await expect(page.getByRole('heading', { name: 'Appointments that need an outcome' })).toBeFocused()
  await expect(page.getByText(state.first.customerName, { exact: true })).toHaveCount(0)

  state.failNext = true
  await page.getByRole('button', { name: 'Show more appointments' }).click()
  await expect(page.getByRole('alert')).toContainText('Unable to load more appointments')
  await capture(page, 'error')
  state.failNext = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(state.third.customerName, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show more appointments' })).toHaveCount(0)
})

test('a completed diary shows the empty state, and stylists cannot load the filter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.first.status = 'Completed'
  state.second.status = 'NoShow'
  await page.goto(location)
  await expect(page.getByText('No ended appointments need an outcome.')).toBeVisible()
  await capture(page, 'empty')

  await page.unrouteAll()
  const stylist = await fixture(page, 'Stylist')
  await page.goto(location)
  await expect(page.getByLabel('Diary date')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Needs outcome' })).toHaveCount(0)
  expect(stylist.requests).toHaveLength(0)
})
