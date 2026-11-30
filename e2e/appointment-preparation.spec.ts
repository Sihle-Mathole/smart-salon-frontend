import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'

const salon = 'synthetic-studio'
const publicPath = `/api/public/salons/${salon}`
const instructions = 'Please arrive 10 minutes early.\nBring a reference photo of the colour you want.'
const service = { id: 'colour', name: 'Colour touch-up', category: 'Hair', categoryId: 'hair',
  description: 'Refresh your colour between full appointments.', durationMinutes: 60, price: 650, active: true, imageUrl: null }
const staff = { id: 'mia', name: 'Mia Dlamini', title: 'Stylist', serviceIds: [service.id], color: '#245849' }
const day = shiftDate(today(), 2)
const start = day + 'T08:00:00Z'

async function fixture(page: Page) {
  const state = { preparationInstructions: null as string | null, writes: [] as string[], bookings: 0 }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const listed = { ...service, preparationInstructions: state.preparationInstructions }
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic',
      expiresAt: '2099-01-01', name: 'Synthetic Owner', role: 'Owner', salonName: 'Synthetic Studio', salonSlug: salon } })
    if (pathname === '/api/salon/services') return route.fulfill({ json: [listed] })
    if (pathname === '/api/salon/categories') return route.fulfill({ json: [{ id: 'hair', name: 'Hair' }] })
    if (pathname === '/api/salon/services/' + service.id && request.method() === 'PUT') {
      const value = request.postDataJSON().preparationInstructions as string
      state.writes.push(value)
      state.preparationInstructions = value || null
      return route.fulfill({ json: { id: service.id } })
    }
    if (pathname === publicPath) return route.fulfill({ json: {
      name: 'Synthetic Studio', slug: salon, description: 'Hair care by appointment in Rosebank.',
      address: '42 Example Lane, Johannesburg', phone: '+27820000001', hours: [],
      services: [listed], staff: [staff],
    } })
    if (pathname === publicPath + '/availability') return route.fulfill({
      json: searchParams.get('date') === day ? [{ start, staffId: staff.id, staffName: staff.name }] : [],
    })
    if (pathname === publicPath + '/next-available-dates') return route.fulfill({ json: { through: shiftDate(today(), 7), dates: [day] } })
    if (pathname === publicPath + '/bookings' && request.method() === 'POST') {
      expect(request.postDataJSON()).not.toHaveProperty('preparationInstructions')
      state.bookings++
      return route.fulfill({ json: {
        reference: 'SS-SYNTHETIC', salonName: 'Synthetic Studio', address: '42 Example Lane, Johannesburg', phone: '+27820000001',
        serviceName: service.name, staffName: staff.name, start, end: day + 'T09:00:00Z', price: service.price, status: 'Pending',
        preparationInstructions: state.preparationInstructions,
      } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  return state
}

async function openService(page: Page) {
  await page.goto('/app/services')
  await page.getByRole('button', { name: `Edit ${service.name}` }).click()
  return page.getByRole('dialog', { name: 'Edit service' })
}

async function openBookingDetails(page: Page) {
  await page.goto(`/s/${salon}`)
  await page.getByRole('button', { name: `Book ${service.name}` }).click()
  await page.getByLabel('Appointment date').fill(day)
  await page.getByRole('button', { name: '10:00', exact: true }).click()
  await page.getByRole('button', { name: 'Your details' }).click()
}

async function capture(page: Page, state: string) {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  if (!process.env.CAPTURE_APPOINTMENT_PREPARATION) return
  await page.screenshot({ path: `.impeccable/review/appointment-preparation-${state}-${width}.png`,
    fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`owner saves preparation instructions that clients see on booking at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    const dialog = await openService(page)
    const textarea = dialog.getByLabel('Preparation instructions (optional)')
    await expect(textarea).toBeEmpty()
    await expect(textarea).toHaveAttribute('maxlength', '500')
    await textarea.fill(' ' + instructions + ' ')
    await capture(page, 'editor')
    await dialog.getByRole('button', { name: 'Save service' }).click()
    await expect(dialog).toHaveCount(0)
    expect(state.writes).toEqual([instructions])

    await openBookingDetails(page)
    const preparation = page.getByRole('region', { name: 'Before your appointment' })
    await expect(preparation.getByText('Please arrive 10 minutes early.', { exact: false })).toBeVisible()
    expect(await preparation.locator('p').textContent()).toBe(instructions)
    expect((await preparation.boundingBox())!.y).toBeLessThan((await page.getByLabel('Full name').boundingBox())!.y)
    await capture(page, 'details')
    await page.getByLabel('Full name').fill('Synthetic Client')
    await page.getByLabel('Mobile number').fill('0821234567')
    await page.getByRole('checkbox', { name: /I agree that/ }).check()
    await page.getByRole('button', { name: 'Request appointment' }).click()
    await expect(page.getByText('SS-SYNTHETIC')).toBeVisible()
    const pending = page.getByText("Awaiting the salon's confirmation.", { exact: true })
    await expect(pending).toBeVisible()
    expect(await pending.evaluate(element => element.getBoundingClientRect().bottom + window.scrollY)).toBeLessThan(900)
    expect(await preparation.locator('p').textContent()).toBe(instructions)
    expect(state.bookings).toBe(1)
    await capture(page, 'confirmation')

    if (width === 320) {
      const edit = await openService(page)
      const saved = edit.getByLabel('Preparation instructions (optional)')
      await expect(saved).toHaveValue(instructions)
      await saved.clear()
      await edit.getByRole('button', { name: 'Save service' }).click()
      await expect(edit).toHaveCount(0)
      expect(state.writes).toEqual([instructions, ''])
      await openBookingDetails(page)
      await expect(preparation).toHaveCount(0)
    }
  })
}
