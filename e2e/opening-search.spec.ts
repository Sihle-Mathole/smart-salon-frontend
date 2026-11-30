import { expect, test, type Page } from '@playwright/test'

const salonPath = '/api/public/salons/example-studio'
const today = '2026-11-24'
const firstOpening = '2026-11-25T08:00:00Z'
const savedClient = { id: 'client-1', name: 'Amara Ndlovu', mobile: '+27821234567', email: 'saved@example.test' }
const service = { id: 'braids', name: 'Braids', category: 'Hair', durationMinutes: 60, active: true, price: 250 }
const leah = { id: 'leah', name: 'Leah Mohale', serviceIds: [service.id], active: true }
const amara = { id: 'amara', name: 'Amara Dlamini', serviceIds: [service.id], active: true }
const team = [leah, amara, { id: 'ada', name: 'Ada Nkosi', serviceIds: [], active: true }]
const available = [
  { start: firstOpening, staffId: leah.id, staffName: leah.name },
  { start: firstOpening, staffId: amara.id, staffName: amara.name },
  { start: '2026-11-25T08:15:00Z', staffId: leah.id, staffName: leah.name },
  { start: '2026-11-25T08:30:00Z', staffId: amara.id, staffName: amara.name },
  { start: '2026-11-25T08:45:00Z', staffId: leah.id, staffName: leah.name },
  { start: '2026-11-26T09:00:00Z', staffId: amara.id, staffName: amara.name },
]

async function fixture(page: Page, role = 'Owner') {
  await page.clock.setFixedTime(new Date(`${today}T10:00:00+02:00`))
  const state = { empty: false, conflict: false, searches: [] as URLSearchParams[], bookings: [] as unknown[], lookups: [] as string[] }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    switch (pathname) {
      case '/api/auth/refresh':
        return route.fulfill({ json: {
          name: 'Example team member', role, salonName: 'Example Studio', salonSlug: 'example-studio',
          staffId: leah.id, accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z',
        } })
      case '/api/salon/services':
        return route.fulfill({ json: [service, { ...service, id: 'inactive', name: 'Inactive service', active: false }] })
      case '/api/salon/staff':
        return route.fulfill({ json: team.map(person => ({
          ...person, title: 'Stylist', color: '#245849', workingHours: [],
        })) })
      case '/api/salon/appointments/openings':
        state.searches.push(searchParams)
        return route.fulfill({ json: state.empty ? [] : available.filter(slot => {
          const date = slot.start.slice(0, 10)
          return date >= searchParams.get('from')! && date <= searchParams.get('to')!
            && (!searchParams.has('staffId') || slot.staffId === searchParams.get('staffId'))
        }) })
      case '/api/salon/customers/booking-lookup': {
        const { query } = request.postDataJSON()
        state.lookups.push(query)
        return route.fulfill({ json: query === 'Ndlovu' || query === '082 123' ? [savedClient] : [] })
      }
      case salonPath:
        return route.fulfill({ json: { name: 'Example Studio', services: [service], staff: team } })
      case salonPath + '/availability':
        return route.fulfill({ json: [available[2]] })
      case '/api/salon/appointments':
        if (request.method() !== 'POST') return route.fulfill({ json: [] })
        state.bookings.push(request.postDataJSON())
        if (state.conflict) return route.fulfill({ status: 409, json: { title: 'That time is no longer available.' } })
        return route.fulfill({ json: { reference: 'SS-EXAMPLE', start: firstOpening } })
      default:
        return route.fulfill({ json: [] })
    }
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_OPENINGS) return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `.impeccable/review/opening-search-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled' })
}

async function clientDetails(page: Page) {
  await page.getByLabel('Full name').fill('Example Client')
  await page.getByLabel('Mobile number').fill('0821234567')
  await page.getByRole('checkbox', { name: /The client agrees/ }).check()
}

async function captureClient(page: Page, state: string) {
  if (!process.env.CAPTURE_BOOKING_CLIENT) return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `.impeccable/review/booking-client-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled' })
}

async function openClientDetails(page: Page, fromOpening: boolean) {
  if (fromOpening) {
    await page.getByRole('button', { name: 'Find an opening' }).click()
    const finder = page.getByRole('dialog', { name: 'Find an opening' })
    await finder.getByLabel('Service', { exact: true }).selectOption(service.id)
    await finder.getByRole('button', { name: 'Search openings' }).click()
    await finder.getByRole('button', { name: /^Choose 10:00 with Leah/ }).click()
  } else {
    await page.getByRole('button', { name: 'New appointment', exact: true }).click()
    await page.getByRole('button', { name: /Braids/ }).click()
    await page.getByRole('button', { name: 'Find a time' }).click()
    await page.getByRole('button', { name: '10:15', exact: true }).click()
    await page.getByRole('button', { name: 'Your details' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Client details' })).toBeVisible()
}

for (const width of [320, 768, 1440]) {
  test(`front desk books for a saved client at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 768 ? 'Receptionist' : 'Owner')
    await page.goto('/app/appointments')
    await openClientDetails(page, width !== 1440)
    const dialog = page.getByRole('dialog')
    const trigger = dialog.getByRole('button', { name: 'Find a saved client' })
    await trigger.click()
    const term = dialog.getByLabel('Name or mobile number')
    await expect(term).toBeFocused()
    const query = width === 768 ? '082 123' : 'Ndlovu'
    await term.fill(query)
    await term.press('Enter')
    const match = dialog.getByRole('button', { name: /Amara Ndlovu/ })
    await expect(match).toContainText(savedClient.mobile)
    expect(state.lookups).toEqual([query])
    expect(await dialog.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(width)
    await captureClient(page, 'matches')
    await match.click()
    const email = dialog.getByLabel('Booking email (optional)')
    await expect(email).toHaveValue(savedClient.email)
    await expect(email).toBeFocused()
    await expect(email).toHaveAccessibleDescription('Changes apply only to this appointment. The saved email stays the same.')
    await expect(dialog.getByText(savedClient.mobile, { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('Full name')).toHaveCount(0)
    const alternateEmail = width === 768 ? '' : width === 1440 ? savedClient.email : 'visit@example.test'
    await email.fill(alternateEmail)
    await captureClient(page, 'selected')
    await dialog.getByRole('checkbox', { name: /The client agrees/ }).check()
    await dialog.getByRole('button', { name: 'Request appointment' }).click()
    await expect(dialog).toHaveCount(0)
    expect(state.bookings).toEqual([expect.objectContaining({
      customerId: savedClient.id, email: alternateEmail || null, serviceId: service.id,
    })])
    expect(state.bookings[0]).not.toHaveProperty('name')
    expect(state.bookings[0]).not.toHaveProperty('mobile')
  })

  test(`front desk finds an opening and books it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 768 ? 'Receptionist' : 'Owner')
    await page.goto('/app/appointments')
    const trigger = page.getByRole('button', { name: 'Find an opening' })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Find an opening' })
    await expect(dialog.getByLabel('From', { exact: true })).toHaveValue(today)
    await expect(dialog.getByLabel('Through', { exact: true })).toHaveValue('2026-11-30')
    await dialog.getByLabel('Service').selectOption(service.id)
    await expect(dialog.getByRole('option', { name: 'Inactive service' })).toHaveCount(0)
    await expect(dialog.getByRole('option', { name: 'Ada Nkosi' })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Search openings' }).click()
    const result = dialog.getByRole('button', { name: /^Choose 10:00 with Leah/ })
    await expect(result).toBeVisible()
    expect(Object.fromEntries(state.searches[0])).toEqual({ serviceId: service.id, from: today, to: '2026-11-30' })
    const day = dialog.getByRole('region', { name: /^Wednesday/ })
    const additional = day.getByRole('button', { name: /^Choose 10:45/ })
    await expect(additional).toBeHidden()
    await day.getByText(/Show 1 more/).click()
    await expect(additional).toBeVisible()
    await day.getByText(/Show fewer/).click()
    await expect(additional).toBeHidden()
    expect(await dialog.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'results')

    await result.click()
    const booking = page.getByRole('dialog', { name: 'New appointment' })
    await expect(booking.getByRole('heading', { name: 'Client details' })).toBeFocused()
    const summary = booking.getByRole('complementary', { name: 'Appointment summary' })
    await expect(summary).toContainText('Braids')
    await expect(summary).toContainText('10:00 SAST')
    await expect(summary).toContainText(leah.name)
    await capture(page, 'booking')
    await clientDetails(page)
    await booking.getByRole('button', { name: 'Request appointment' }).click()
    await expect(booking).toHaveCount(0)
    await expect(page.getByLabel('Diary date')).toHaveValue('2026-11-25')
    await expect(trigger).toBeFocused()
    expect(state.bookings).toEqual([expect.objectContaining({ serviceId: service.id, staffId: leah.id, start: firstOpening })])
  })
}

test('staff can move between saved-client lookup and new client details', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await fixture(page)
  await page.goto('/app/appointments')
  await openClientDetails(page, true)
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Full name').fill('New client draft')
  await dialog.getByRole('button', { name: 'Find a saved client' }).click()
  await dialog.getByLabel('Name or mobile number').fill('Unknown name')
  await dialog.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('No clients match')
  await captureClient(page, 'empty')
  await dialog.getByRole('button', { name: 'Cancel search' }).click()
  await expect(dialog.getByLabel('Full name')).toHaveValue('New client draft')
  await dialog.getByRole('button', { name: 'Find a saved client' }).click()
  await dialog.getByLabel('Name or mobile number').fill('Ndlovu')
  await dialog.getByRole('button', { name: 'Search', exact: true }).click()
  await dialog.getByRole('button', { name: /Amara Ndlovu/ }).click()
  await dialog.getByRole('button', { name: 'Enter a new client' }).click()
  await expect(dialog.getByLabel('Full name')).toHaveValue('')
  await expect(dialog.getByLabel('Full name')).toBeFocused()
  await expect(dialog.getByLabel('Email address (optional)')).toHaveValue('')
})

test('a narrow search can be retried and a taken opening returns to live availability', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const state = await fixture(page)
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: 'Find an opening' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Service').selectOption(service.id)
  await dialog.getByLabel('Stylist').selectOption(leah.id)
  await dialog.getByLabel('Through', { exact: true }).fill('2026-12-01')
  await expect(dialog.getByRole('button', { name: 'Search openings' })).toBeDisabled()
  await expect(dialog.getByLabel('Through', { exact: true })).toHaveAccessibleDescription('Choose a range of seven days or fewer.')
  await capture(page, 'invalid-range')
  await dialog.getByLabel('Through', { exact: true }).fill('2027-02-23')
  await expect(dialog.getByLabel('Through', { exact: true })).toHaveAccessibleDescription('Choose an end date within the next 90 days.')
  await dialog.getByLabel('From', { exact: true }).fill('2026-11-25')
  await dialog.getByLabel('Through', { exact: true }).fill(today)
  await expect(dialog.getByLabel('Through', { exact: true })).toHaveAccessibleDescription('Choose the start date or a later date.')
  await dialog.getByLabel('From', { exact: true }).fill(today)
  await dialog.getByLabel('Through', { exact: true }).fill('2026-11-25')
  state.empty = true
  await dialog.getByRole('button', { name: 'Search openings' }).click()
  await expect(dialog.getByText('No openings match this search. Try different dates or choose Any stylist.')).toBeVisible()
  expect(Object.fromEntries(state.searches[0])).toEqual({ serviceId: service.id, staffId: leah.id, from: today, to: '2026-11-25' })
  await capture(page, 'empty')
  state.empty = false
  state.conflict = true
  await dialog.getByRole('button', { name: 'Search openings' }).click()
  await dialog.getByRole('button', { name: /^Choose 10:00 with Leah/ }).click()
  await clientDetails(page)
  await dialog.getByRole('button', { name: 'Request appointment' }).click()
  await expect(dialog.getByRole('alert')).toContainText('That time is no longer available.')
  await expect(dialog.getByRole('button', { name: '10:15', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '10:00', exact: true })).toHaveCount(0)
  await capture(page, 'conflict')
})

test('Booking capacity carries the selected week and service into the finder', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await fixture(page)
  await page.goto('/app/staff?view=coverage')
  await page.getByRole('button', { name: 'Booking capacity' }).click()
  await page.getByRole('button', { name: 'Next week' }).click()
  await page.getByLabel('Service', { exact: true }).selectOption(service.id)
  const link = page.getByRole('link', { name: 'Find an opening' })
  await expect(link).toBeVisible()
  await capture(page, 'capacity-entry')
  await link.click()
  const dialog = page.getByRole('dialog', { name: 'Find an opening' })
  await expect(dialog.getByLabel('Service')).toHaveValue(service.id)
  await expect(dialog.getByLabel('From', { exact: true })).toHaveValue('2026-11-30')
  await expect(dialog.getByLabel('Through', { exact: true })).toHaveValue('2026-12-06')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Find an opening' })).toBeFocused()
})

test('stylist cannot open the finder from a direct link', async ({ page }) => {
  await fixture(page, 'Stylist')
  await page.goto('/app/appointments?opening=1')
  await expect(page.getByRole('heading', { name: 'Your appointments.' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Find an opening' })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Booking capacity only offers opening search within the selected week and booking horizon', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await fixture(page)
  await page.goto('/app/staff?view=coverage')
  await page.getByRole('button', { name: 'Booking capacity' }).click()
  const next = page.getByRole('button', { name: 'Next week' })
  const previous = page.getByRole('button', { name: 'Previous week' })
  for (let week = 0; week < 14; week++) await next.click()
  const link = page.getByRole('link', { name: 'Find an opening' })
  await expect(link).toHaveCount(0)
  await expect(page.getByText('You can search openings up to 90 days ahead.')).toBeVisible()
  await capture(page, 'capacity-limit')
  await previous.click()
  await link.click()
  const dialog = page.getByRole('dialog', { name: 'Find an opening' })
  await expect(dialog.getByLabel('From', { exact: true })).toHaveValue('2027-02-22')
  await expect(dialog.getByLabel('Through', { exact: true })).toHaveValue('2027-02-22')
})
