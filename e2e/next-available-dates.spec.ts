import { expect, test, type Page } from '@playwright/test'
import { longDate, shiftDate, today } from '../src/lib/format'

const salon = 'synthetic-studio'
const root = `/api/public/salons/${salon}`
const selectedDate = today()
const firstOpening = shiftDate(selectedDate, 2)
const suggestions = [firstOpening, shiftDate(selectedDate, 4), shiftDate(selectedDate, 5)]
const service = { id: 'colour', name: 'Colour touch-up', price: 650, durationMinutes: 60, category: 'Hair', description: 'Refresh your colour.' }
const stylist = { id: 'mia', name: 'Mia Dlamini', title: 'Stylist', color: '#245849', serviceIds: [service.id] }

async function fixture(page: Page, closed = false) {
  const state = { fail: false, noSuggestions: false, taken: false, searches: [] as URLSearchParams[], availability: [] as URLSearchParams[] }
  await page.route('**/api/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === root) return route.fulfill({ json: {
      name: 'Synthetic Studio', slug: salon, description: 'Hair care by appointment in Rosebank.',
      address: '42 Example Lane, Johannesburg', phone: '+27820000001', hours: [], waitlistEnabled: true,
      services: [service], staff: [stylist],
      hoursAdjustments: closed ? [{ date: selectedDate, open: null, close: null }] : [],
    } })
    if (pathname === root + '/availability') {
      state.availability.push(searchParams)
      return route.fulfill({ json: !state.taken && searchParams.get('date') === firstOpening
        ? [{ start: firstOpening + 'T08:00:00Z', staffId: stylist.id, staffName: stylist.name }]
        : [] })
    }
    if (pathname === root + '/next-available-dates') {
      state.searches.push(searchParams)
      if (state.fail) return route.fulfill({ status: 503, json: { title: 'Please try again.' } })
      return route.fulfill({ json: {
        through: shiftDate(searchParams.get('after')!, 7),
        dates: state.noSuggestions || searchParams.get('after') !== selectedDate ? [] : suggestions,
      } })
    }
    return route.fulfill({ status: 401, json: {} })
  })
  return state
}

async function openTimes(page: Page) {
  await page.goto(`/s/${salon}`)
  await page.getByRole('button', { name: `Book ${service.name}` }).click()
  await expect(page.getByLabel('Appointment date')).toHaveValue(selectedDate)
}

async function capture(page: Page, state: string) {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  if (!process.env.CAPTURE_NEXT_DATES) return
  await page.screenshot({ path: `.impeccable/review/next-available-dates-${state}-${width}.png`,
    fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`choosing a suggested date checks live times at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await openTimes(page)
    await page.getByLabel('Your preferred specialist').selectOption(stylist.id)
    const region = page.getByRole('region', { name: 'Next available dates' })
    const first = region.getByRole('button', { name: longDate(firstOpening) })
    await expect(first).toBeVisible()
    await expect(region.getByRole('button')).toHaveCount(3)
    expect(Object.fromEntries(state.searches.at(-1)!)).toEqual({ serviceId: service.id, staffId: stylist.id, after: selectedDate })
    await expect(page.getByRole('button', { name: 'Join the waitlist' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Your details' })).toBeDisabled()
    await capture(page, 'suggestions')

    await first.focus()
    await first.press('Enter')
    await expect(page.getByLabel('Appointment date')).toHaveValue(firstOpening)
    await expect(page.getByRole('heading', { name: 'Available times' })).toBeFocused()
    await expect(page.getByLabel('Your preferred specialist')).toHaveValue(stylist.id)
    const time = page.getByRole('button', { name: '10:00' })
    await expect(time).toHaveAttribute('aria-pressed', 'false')
    expect(Object.fromEntries(state.availability.at(-1)!)).toEqual({ serviceId: service.id, staffId: stylist.id, date: firstOpening })
    expect(state.searches.some(query => query.get('after') === firstOpening)).toBe(false)
    await expect(region).toHaveCount(0)
    if (width === 320) await capture(page, 'times')
    await time.click()
    await page.getByRole('button', { name: 'Your details' }).click()
    await expect(page.getByLabel('Full name')).toBeVisible()
  })
}

test('a closed day can retry the date lookup and explain an empty week', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const state = await fixture(page, true)
  state.fail = true
  await openTimes(page)
  await expect(page.getByText('The salon is closed on this date.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Join the waitlist' })).toHaveCount(0)
  const search = page.getByRole('region', { name: 'Next available dates' })
  const retry = search.getByRole('button', { name: 'Retry date search' })
  await expect(retry).toBeVisible()
  expect(state.searches[0].has('staffId')).toBe(false)
  await retry.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(retry).toBeFocused()
  await expect(retry).toHaveCSS('outline-color', 'rgb(36, 88, 73)')
  await capture(page, 'retry')
  state.fail = false
  state.noSuggestions = true
  await retry.click()
  await expect(search.getByRole('heading')).toBeFocused()
  await expect(search.getByRole('status')).toContainText('No openings through ' + longDate(shiftDate(selectedDate, 7)))
  await capture(page, 'empty')
})

test('a date with no remaining slots never becomes a selected booking time', async ({ page }) => {
  const state = await fixture(page)
  await openTimes(page)
  const next = page.getByRole('button', { name: longDate(firstOpening) })
  await expect(next).toBeVisible()
  state.taken = true
  await next.click()
  await expect(page.getByLabel('Appointment date')).toHaveValue(firstOpening)
  await expect(page.getByText(/No openings through/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Your details' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Join the waitlist' })).toBeVisible()
  const limit = shiftDate(selectedDate, 90)
  await page.getByLabel('Appointment date').fill(limit)
  await expect(page.getByText('Try a different date or choose any available specialist.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Next available dates' })).toHaveCount(0)
  expect(state.searches.some(query => query.get('after') === limit)).toBe(false)
})
