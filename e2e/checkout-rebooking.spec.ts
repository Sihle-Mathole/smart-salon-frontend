import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import type { NextAppointment } from '../src/components/NextVisitBooking'

const checkout = '/app/appointments/completed-visit/checkout'
const checkoutApi = '/api/salon/appointments/completed-visit/checkout'
const client = 'Synthetic Client'

async function fixture(page: Page, role = 'Receptionist') {
  const state = {
    visit: null as NextAppointment | null,
    lostResponse: false,
    conflict: false,
    empty: false,
    requests: [] as { requestId: string; serviceId: string; staffId: string; start: string; email: string; consent: boolean }[],
  }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Reception',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (pathname === checkoutApi) return route.fulfill({ json: {
      appointmentId: 'completed-visit', reference: 'SS-ORIGINAL', clientName: client,
      appointmentStatus: 'Completed', serviceName: 'Colour treatment', staffName: 'Synthetic Stylist',
      start: `${today()}T08:00:00+02:00`, end: `${today()}T09:00:00+02:00`,
      price: 650, paid: 0, balance: 650, paymentStatus: 'Unpaid', canComplete: false, canPay: true,
      payments: [], retail: [], retailTotal: 0, total: 650, canAddProducts: true,
      rebooking: { serviceId: 'colour', staffId: 'first-stylist', bookingEmail: 'client@example.test', nextVisit: state.visit },
    } })
    if (pathname === '/api/public/salons/synthetic-studio') return route.fulfill({ json: {
      services: [{ id: 'colour', name: 'Colour treatment', price: 650 }, { id: 'cut', name: 'Haircut', price: 270 }],
      staff: [{ id: 'first-stylist', name: 'Synthetic Stylist', serviceIds: ['colour'] },
        { id: 'second-stylist', name: 'Synthetic Second Stylist', serviceIds: ['colour', 'cut'] }],
    } })
    if (pathname.endsWith('/availability')) {
      const staffId = searchParams.get('staffId') || 'second-stylist'
      return route.fulfill({ json: state.empty ? [] : [{
        start: `${searchParams.get('date')}T10:00:00+02:00`, staffId,
        staffName: staffId === 'first-stylist' ? 'Synthetic Stylist' : 'Synthetic Second Stylist',
      }] })
    }
    if (pathname === checkoutApi + '/next-visit') {
      const input = request.postDataJSON()
      state.requests.push(input)
      if (state.conflict) {
        state.conflict = false
        return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Please choose another slot.' } })
      }
      state.visit ??= {
        id: 'next-visit', reference: 'SS-NEXT', status: 'Confirmed', start: input.start,
        serviceName: input.serviceId === 'colour' ? 'Colour treatment' : 'Haircut',
        staffName: input.staffId === 'first-stylist' ? 'Synthetic Stylist' : 'Synthetic Second Stylist',
      }
      if (state.lostResponse) {
        state.lostResponse = false
        return route.fulfill({ status: 503, json: { title: 'Connection lost while confirming the visit.' } })
      }
      return route.fulfill({ json: state.visit })
    }
    if (pathname === '/api/salon/appointments' && state.visit)
      return route.fulfill({ json: [{
        ...state.visit, customerName: client, serviceId: 'colour', staffId: 'first-stylist',
        staffColor: '#245849', price: 650, end: state.visit.start.replace('T10:', 'T11:'),
      }] })
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, name: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/checkout-rebook-${name}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`reception can book the next visit during unpaid checkout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await page.goto(checkout)
    const region = page.getByRole('region', { name: 'Next visit' })
    await region.getByRole('button', { name: 'Book next visit' }).click()
    await expect(region.getByRole('heading', { name: 'Booking details' })).toBeFocused()
    await expect(region.getByLabel('Service', { exact: true })).toHaveValue('colour')
    await expect(region.getByLabel('Stylist', { exact: true })).toHaveValue('first-stylist')
    await expect(region.getByLabel('Booking email (optional)')).toHaveValue('client@example.test')
    await region.getByRole('button', { name: 'In 4 weeks' }).click()
    await expect(region.getByLabel('Appointment date')).toHaveValue(shiftDate(today(), 28))
    await region.getByRole('button', { name: 'In 8 weeks' }).click()
    const date = shiftDate(today(), 56)
    await expect(region.getByLabel('Appointment date')).toHaveValue(date)
    const slot = region.getByLabel('Available time (SAST)')
    await expect(slot).toBeEnabled()
    await slot.selectOption({ label: '10:00' })
    const confirm = region.getByRole('button', { name: 'Confirm next visit' })
    await expect(confirm).toBeDisabled()
    await region.getByRole('checkbox').check()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
    await capture(page, String(width))
    await confirm.click()
    await expect(region.getByRole('link', { name: 'View next visit' })).toBeVisible()
    await expect(region.getByText('SS-NEXT')).toBeVisible()
    await expect(page.getByText('Unpaid', { exact: true })).toBeVisible()
    expect(state.requests).toHaveLength(1)
    expect(state.requests[0]).toMatchObject({ serviceId: 'colour', staffId: 'first-stylist', consent: true, start: `${date}T10:00:00+02:00` })
    if (width === 390) await capture(page, 'saved-390')
    await page.reload()
    await region.getByRole('link', { name: 'View next visit' }).click()
    await expect(page.getByLabel('Diary date')).toHaveValue(date)
    await expect(page.getByRole('dialog', { name: 'Appointment details' })).toContainText('SS-NEXT')
  })
}

test('a lost rebooking response is retried with the original request ID', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.lostResponse = true
  await page.goto(checkout)
  await page.getByRole('button', { name: 'Book next visit' }).click()
  const region = page.getByRole('region', { name: 'Next visit' })
  await region.getByLabel('Available time (SAST)').selectOption({ label: '10:00' })
  await region.getByRole('checkbox').check()
  await region.getByRole('button', { name: 'Confirm next visit' }).click()
  await expect(region.getByRole('alert')).toContainText('Connection lost')
  await expect(region.getByLabel('Service', { exact: true })).toBeDisabled()
  await region.getByRole('button', { name: 'Close booking form' }).click()
  await expect(region.getByRole('button', { name: 'Book next visit' })).toBeFocused()
  await region.getByRole('button', { name: 'Book next visit' }).click()
  await expect(region.getByRole('alert')).toContainText('Connection lost')
  await capture(page, 'error-390')
  await region.getByRole('button', { name: 'Retry booking request' }).click()
  await expect(region.getByRole('link', { name: 'View next visit' })).toBeVisible()
  expect(state.requests).toHaveLength(2)
  expect(state.requests[0]).toEqual(state.requests[1])
})

test('a slot taken during booking can be replaced with a new service, stylist, and date', async ({ page }) => {
  const state = await fixture(page)
  state.conflict = true
  await page.goto(checkout)
  const region = page.getByRole('region', { name: 'Next visit' })
  await region.getByRole('button', { name: 'Book next visit' }).click()
  const slot = region.getByLabel('Available time (SAST)')
  await slot.selectOption({ label: '10:00' })
  await region.getByRole('checkbox').check()
  await region.getByRole('button', { name: 'Confirm next visit' }).click()
  await expect(region.getByRole('alert')).toContainText('That time is no longer available')
  await expect(slot).toHaveValue('')
  await region.getByLabel('Service', { exact: true }).selectOption('cut')
  await region.getByLabel('Stylist', { exact: true }).selectOption('second-stylist')
  const date = shiftDate(today(), 12)
  state.empty = true
  await region.getByLabel('Appointment date').fill(date)
  await expect(region.getByText('No times available.', { exact: false })).toBeVisible()
  state.empty = false
  await region.getByLabel('Appointment date').fill(shiftDate(date, 1))
  await slot.selectOption({ label: '10:00' })
  await region.getByRole('button', { name: 'Confirm next visit' }).click()
  await expect(region.getByRole('link', { name: 'View next visit' })).toBeVisible()
  expect(state.requests.at(-1)).toMatchObject({ serviceId: 'cut', staffId: 'second-stylist', start: `${shiftDate(date, 1)}T10:00:00+02:00` })
})
