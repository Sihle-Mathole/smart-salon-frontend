import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'

const appointmentId = 'past-visit'
const customer = 'Synthetic Client'
const service = 'Colour touch-up'
const listPath = '/api/salon/customers/due-for-rebooking'

interface ContactRequest {
  requestId: string
  expectedVersion: number
  callbackDate: string | null
  note: string
}

async function fixture(page: Page, role = 'Receptionist') {
  const state = {
    booked: false, interval: null as number | null, currentDay: today(), loseContactResponse: false,
    contacts: [] as (ContactRequest & { version: number; recordedBy: string; recordedAt: string })[],
    requests: [] as ContactRequest[],
  }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname: path, searchParams } = new URL(request.url())
    if (path === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Reception',
      role, salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (path === listPath) {
      const lastContact = state.contacts[0] ?? null
      const items = [
        { appointmentId, clientName: customer, serviceName: service, staffName: 'Synthetic Stylist',
          lastVisit: `${shiftDate(today(), -49)}T12:00:00+02:00`, returnIntervalDays: 42, daysOverdue: 7, lastContact },
        { appointmentId: 'today-visit', clientName: 'Another Client', serviceName: 'Wash and style',
          staffName: 'Synthetic Second Stylist', lastVisit: `${shiftDate(today(), -28)}T12:00:00+02:00`,
          returnIntervalDays: 28, daysOverdue: 0 },
      ]
      const futureCallback = !!lastContact?.callbackDate && lastContact.callbackDate > state.currentDay
      const eligible = state.booked ? items.slice(1) : items
      return route.fulfill({ json: {
        items: searchParams.get('scheduled') === 'true'
          ? eligible.filter(item => item.appointmentId === appointmentId && futureCallback)
          : eligible.filter(item => item.appointmentId !== appointmentId || !futureCallback),
        hasMore: false,
      } })
    }
    if (path === `${listPath}/${appointmentId}/contacts`) {
      if (request.method() === 'GET') return route.fulfill({ json: { items: state.contacts, hasMore: false } })
      const input = request.postDataJSON() as ContactRequest
      state.requests.push(input)
      let entry = state.contacts.find(contact => contact.requestId === input.requestId)
      if (!entry) {
        expect(input.expectedVersion).toBe(state.contacts.length)
        entry = { ...input, version: state.contacts.length + 1, recordedBy: 'Synthetic Reception', recordedAt: `${today()}T11:00:00+02:00` }
        state.contacts.unshift(entry)
      }
      if (state.loseContactResponse) {
        state.loseContactResponse = false
        return route.fulfill({ status: 503, json: { title: 'Temporary connection error' } })
      }
      return route.fulfill({ json: entry })
    }
    if (path === `/api/salon/appointments/${appointmentId}/checkout`) return route.fulfill({ json: {
      rebooking: { serviceId: 'colour', staffId: 'stylist', bookingEmail: 'client@example.test',
        nextVisit: { id: 'unrelated-visit', status: 'Confirmed', serviceName: 'Manicure' } },
    } })
    if (path === '/api/public/salons/synthetic-studio') return route.fulfill({ json: {
      services: [{ id: 'colour', name: service, price: 650 }],
      staff: [{ id: 'stylist', name: 'Synthetic Stylist', serviceIds: ['colour'] }],
    } })
    if (path.endsWith('/availability')) return route.fulfill({ json: [{
      start: `${today()}T17:00:00+02:00`, staffId: 'stylist', staffName: 'Synthetic Stylist',
    }] })
    if (path === `${listPath}/${appointmentId}/book`) {
      const input = request.postDataJSON()
      expect(input).toMatchObject({ serviceId: 'colour', staffId: 'stylist', consent: true })
      state.booked = true
      return route.fulfill({ json: { id: 'saved-visit', reference: 'SS-NEXT', start: input.start,
        status: 'Confirmed', serviceName: service, staffName: 'Synthetic Stylist' } })
    }
    if (path === '/api/salon/services') return route.fulfill({ json: [{
      id: 'colour', name: service, description: 'Test service', categoryId: 'hair', category: 'Hair',
      active: true, price: 650, imageUrl: null, durationMinutes: 60, returnIntervalDays: state.interval,
    }] })
    if (path === '/api/salon/categories') return route.fulfill({ json: [{ id: 'hair', name: 'Hair' }] })
    if (path === '/api/salon/services/colour' && request.method() === 'PUT') {
      state.interval = request.postDataJSON().returnIntervalDays
      return route.fulfill({ json: { id: 'colour' } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, name: string) {
  await mkdir('.impeccable/review', { recursive: true })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/due-rebooking-${name}.png`, fullPage: true, animations: 'disabled' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
}

for (const width of [320, 390, 768, 1440]) {
  test(`reception schedules a rebooking callback at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    const callbackDate = shiftDate(today(), 3)
    await page.goto('/app/customers?view=due-for-rebooking')
    const contact = page.getByRole('button', { name: `Contact history for ${customer}, ${service}` })
    await contact.click()
    await expect(page.getByRole('heading', { name: `Contact history for ${customer}` })).toBeFocused()
    await page.getByLabel('Contact outcome').selectOption('Callback')
    await page.getByLabel('Callback date').fill(callbackDate)
    await page.getByLabel('Note (optional)').fill('Asked for a call after lunch.')
    if (width === 390) await capture(page, 'contact-form-390')
    await page.getByRole('button', { name: 'Schedule callback' }).click()
    await expect(page.getByRole('status')).toContainText('Callback scheduled')
    await expect(page.getByText('Asked for a call after lunch.', { exact: true })).toBeVisible()
    if (width === 390) await capture(page, 'contact-saved-390')
    await page.getByRole('button', { name: 'Back to worklist' }).click()
    await expect(page.getByRole('heading', { name: 'Clients due' })).toBeFocused()
    await expect(contact).toHaveCount(0)
    await page.getByRole('button', { name: 'Scheduled callbacks' }).click()
    await expect(contact).toBeVisible()
    await expect(page.getByRole('cell', { name: /Synthetic Reception/ })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Callback date' })).toBeAttached()
    const bookBounds = (await page.getByRole('button', { name: `Book next visit for ${customer}, ${service}` }).boundingBox())!
    const contactBounds = (await contact.boundingBox())!
    if (width === 1440) expect(contactBounds.x).toBeGreaterThanOrEqual(bookBounds.x + bookBounds.width)
    else expect(contactBounds.y).toBeGreaterThanOrEqual(bookBounds.y + bookBounds.height)
    await capture(page, `contact-scheduled-${width}`)
    if (width === 390) {
      state.currentDay = callbackDate
      await page.reload()
      await expect(contact).toBeVisible()
      await expect(page.getByText(/^Callback due /)).toBeVisible()
      await contact.click()
      await expect(page.getByText('Asked for a call after lunch.', { exact: true })).toBeVisible()
    }
  })
}

test('recording a contact retries safely after a lost response and returns focus to the row', async ({ page }) => {
  const state = await fixture(page)
  state.loseContactResponse = true
  await page.goto('/app/customers?view=due-for-rebooking')
  const contact = page.getByRole('button', { name: `Contact history for ${customer}, ${service}` })
  await contact.click()
  await page.getByLabel('Note (optional)').fill('Reached the client.')
  await page.getByRole('button', { name: 'Save contact' }).click()
  await expect(page.getByRole('alert')).toContainText('Temporary connection error')
  await page.getByRole('button', { name: 'Retry saving contact' }).click()
  await expect(page.getByRole('status')).toHaveText('Contact recorded.')
  expect(state.requests[0]).toEqual(state.requests[1])
  expect(state.contacts).toHaveLength(1)
  await page.getByRole('button', { name: 'Back to worklist' }).click()
  await expect(contact).toBeFocused()
  await expect(page.getByText('Contacted', { exact: true })).toBeVisible()
})

for (const width of [320, 390, 768, 1440]) {
  test(`reception books from the due list at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await fixture(page)
    await page.goto('/app/customers')
    await page.getByRole('link', { name: 'Due for rebooking' }).click()
    const trigger = page.getByRole('button', { name: `Book next visit for ${customer}, ${service}` })
    await expect(trigger).toBeVisible()
    await expect(page.getByText('7 days overdue')).toBeVisible()
    await expect(page.getByText('Due today')).toBeVisible()
    await capture(page, String(width))

    await trigger.click()
    await expect(page.getByRole('heading', { name: `Book next visit for ${customer}` })).toBeFocused()
    await expect(page.getByRole('region', { name: 'Book next visit' }).getByText(service, { exact: true })).toBeVisible()
    await expect(page.getByLabel('Service', { exact: true })).toHaveCount(0)
    await expect(page.getByLabel('Stylist', { exact: true })).toHaveValue('stylist')
    await expect(page.getByLabel('Appointment date')).toHaveValue(today())
    if (width === 390) await capture(page, 'form-390')
    await page.getByRole('button', { name: 'Close booking form' }).click()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await page.getByLabel('Available time (SAST)').selectOption({ index: 1 })
    await page.getByRole('checkbox', { name: /The client agreed/ }).check()
    await page.getByRole('button', { name: 'Confirm next visit' }).click()
    await expect(page.getByRole('heading', { name: 'Next visit confirmed' })).toBeFocused()
    await expect(page.getByRole('link', { name: 'View next visit' })).toHaveAttribute('href', /appointment=saved-visit/)
    if (width === 390) await capture(page, 'saved-390')
    await page.getByRole('button', { name: 'Back to due list' }).click()
    await expect(page.getByRole('heading', { name: 'Clients due' })).toBeFocused()
    await expect(trigger).toHaveCount(0)
    await expect(page.getByText('Due today')).toBeVisible()
  })
}

test('owner sets and clears a service return interval', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Owner')
  await page.goto('/app/services')
  const edit = page.getByRole('button', { name: `Edit ${service}` })
  await edit.click()
  const interval = page.getByLabel('Return interval (days, optional)')
  await interval.fill('42')
  await page.getByRole('button', { name: 'Save service' }).click()
  await expect(edit).toBeVisible()
  expect(state.interval).toBe(42)
  await edit.click()
  await expect(interval).toHaveValue('42')
  await interval.scrollIntoViewIfNeeded()
  await capture(page, 'interval-390')
  await interval.clear()
  await page.getByRole('button', { name: 'Save service' }).click()
  await expect(edit).toBeVisible()
  expect(state.interval).toBeNull()
})
