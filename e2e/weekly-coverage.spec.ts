import { expect, test, type Page } from '@playwright/test'

const week = '2026-11-23'
const sunday = '2026-11-29'
const shifts = '/api/salon/staff/leah/shift-adjustments'
const window = (date: string, start: string, end: string) => ({
  start: `${date}T${start}:00+02:00`, end: `${date}T${end}:00+02:00`,
})

async function fixture(page: Page, role = 'Owner', afterSave?: Promise<void>) {
  await page.clock.setFixedTime(new Date('2026-11-24T10:00:00+02:00'))
  const sundayHours = { date: sunday, open: '09:00:00', close: '13:00:00' }
  let shift = { date: sunday, start: '10:00:00', end: '12:00:00', breakStart: null, breakEnd: null }
  const writes: unknown[] = []
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    switch (pathname) {
      case '/api/auth/refresh':
        return route.fulfill({ json: {
          name: 'Example Owner', role, salonName: 'Example Studio', salonSlug: 'example-studio',
          staffId: null, accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z',
        } })
      case '/api/salon/services':
        return route.fulfill({ json: [{ id: 'braid', name: 'Braids', active: true }, { id: 'colour', name: 'Colour', active: true }] })
      case '/api/salon/staff':
        return route.fulfill({ json: [
          { id: 'leah', name: 'Leah Mohale', title: 'Braider', color: '#245849', active: true, serviceIds: ['braid'], workingHours: [] },
          { id: 'amara', name: 'Amara Dlamini', title: 'Colourist', color: '#245849', active: true, serviceIds: ['colour'], workingHours: [] },
        ] })
      case shifts:
        return route.fulfill({ json: { adjustments: [shift], salonHours: [], salonHoursAdjustments: [sundayHours] } })
      case shifts + '/' + sunday:
        writes.push(request.postDataJSON())
        shift = { date: sunday, ...request.postDataJSON() }
        return route.fulfill({ status: 204 })
      case '/api/salon/staff/coverage': {
        if (writes.length) await afterSave
        const from = searchParams.get('from')!
        const colour = searchParams.get('serviceId') === 'colour'
        const capacity = searchParams.get('includeCapacity') === 'true'
        const days = Array.from({ length: 7 }, (_, index) => {
          const date = new Date(from + 'T12:00:00Z')
          date.setUTCDate(date.getUTCDate() + index)
          const day = date.toISOString().slice(0, 10)
          const closed = index === 6 || (from === week && index === 2)
          if (closed && day !== sunday) return { date: day, hours: null, adjustedHours: index === 2, staff: [], gaps: [] }
          if (day !== sunday) {
            const hours = window(day, '09:00', '17:00')
            const bookableMinutes = day === '2026-11-24' ? 420 : 480
            const bookedMinutes = [120, 270, 0, 480, 330, 240, 0][index]
            const staff = [{
              id: 'amara', name: 'Amara Dlamini', working: [hours],
              ...(capacity && { capacity: { bookableMinutes, bookedMinutes, freeMinutes: bookableMinutes - bookedMinutes } }),
            }]
            if (capacity && index === 4 && !colour) staff.push({
              id: 'leah', name: 'Leah Mohale', working: [window(day, '10:00', '16:00')],
              capacity: { bookableMinutes: 360, bookedMinutes: 270, freeMinutes: 90 },
            })
            return { date: day, hours, adjustedHours: false, gaps: [], staff }
          }
          const start = shift.start.slice(0, 5)
          const end = shift.end.slice(0, 5)
          const hours = window(day, '09:00', '13:00')
          const gaps = []
          if (start > '09:00') gaps.push(window(day, '09:00', start))
          if (end < '13:00') gaps.push(window(day, end, '13:00'))
          return {
            date: day, hours, adjustedHours: true,
            staff: colour ? [] : [{
              id: 'leah', name: 'Leah Mohale', working: [window(day, start, end)],
              ...(capacity && { capacity: { bookableMinutes: 120, bookedMinutes: 90, freeMinutes: 30 } }),
            }],
            gaps: colour ? [hours] : gaps,
          }
        })
        return route.fulfill({ json: capacity ? days.filter(day => day.date >= '2026-11-24') : days })
      }
      default:
        return route.fulfill({ json: [] })
    }
  })
  return writes
}

const coverage = (page: Page) => page.getByRole('region', { name: 'Weekly coverage' })
const lastDay = (page: Page) => coverage(page).getByRole('article', { name: /^Sunday/ })

async function capture(page: Page, name: string, dialog = false) {
  if (!process.env.CAPTURE_COVERAGE || (process.env.CAPTURE_COVERAGE === 'capacity' && !name.startsWith('capacity'))) return
  await page.evaluate(async () => {
    await document.fonts.ready
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  const path = `.impeccable/review/weekly-coverage-${name}-${page.viewportSize()!.width}`
  if (dialog) await page.getByRole('dialog').screenshot({ path: path + '.png', animations: 'disabled' })
  else await page.screenshot({ path: path + '.png', animations: 'disabled', fullPage: name.startsWith('capacity') })
}

for (const width of [320, 768, 1440]) {
  test(`owner reads booking capacity and opens the diary at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await fixture(page)
    await page.goto('/app/staff?view=coverage')
    const panel = coverage(page)
    await panel.getByRole('button', { name: 'Booking capacity' }).click()
    const today = panel.getByRole('article', { name: /^Tuesday/ })
    const sundayCapacity = lastDay(page).getByRole('list', { name: 'Booking capacity by stylist' })
    await expect(panel.getByRole('button', { name: 'Booking capacity' })).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.getByRole('article')).toHaveCount(6)
    await expect(panel.getByRole('button', { name: 'Previous week' })).toBeDisabled()
    await expect(today.getByText('2h 30m free').first()).toBeVisible()
    await expect(sundayCapacity.getByText('1h 30m booked', { exact: true })).toBeVisible()
    await expect(sundayCapacity.getByText('30m free', { exact: true })).toBeVisible()
    await expect(sundayCapacity.getByText('75% booked', { exact: true })).toBeVisible()
    const friday = panel.getByRole('article', { name: /^Friday/ })
    await expect(friday.getByText('Day total')).toBeVisible()
    await expect(friday.getByText('10h booked', { exact: true })).toBeVisible()
    const closedDay = panel.getByRole('article', { name: /^Wednesday/ })
    await expect(closedDay.getByText('Closed for the day')).toBeVisible()
    await expect(closedDay.getByRole('link', { name: /^Open diary for Wednesday/ })).toHaveAttribute('href',
      '/app/appointments?date=2026-11-25')
    await expect(panel.getByRole('status')).toContainText('Rest of this week')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, 'capacity')

    await panel.getByLabel('Service', { exact: true }).selectOption('colour')
    await expect(lastDay(page).getByText('No bookable time', { exact: true })).toBeVisible()
    await expect(panel.getByText('Their pending and confirmed bookings for all services count.', { exact: false })).toBeVisible()
    if (width === 320) await capture(page, 'capacity-filtered')
    const diaryLink = lastDay(page).getByRole('link', { name: /^Open diary for Sunday/ })
    await expect(diaryLink).toHaveAttribute('href', '/app/appointments?date=' + sunday)
    await diaryLink.click()
    await expect(page.getByLabel('Diary date')).toHaveValue(sunday)
  })

  test(`owner uses a Sunday gap to edit the dated shift at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const refresh = width === 320 ? Promise.withResolvers<void>() : undefined
    const writes = await fixture(page, 'Owner', refresh?.promise)
    await page.goto('/app/staff')
    await page.getByRole('link', { name: 'Weekly coverage' }).click()
    const panel = coverage(page)
    const day = lastDay(page)
    await expect(panel.getByRole('status')).toHaveText('2 coverage gaps')
    await expect(panel.getByRole('article')).toHaveCount(7)
    await expect(day.getByText('Leah Mohale')).toBeVisible()
    await expect(day.getByText('10:00–12:00')).toBeVisible()
    await expect(day.getByText('Special hours')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, 'week')

    await panel.getByRole('button', { name: 'Go to first gap' }).click()
    await expect(day.getByRole('heading')).toBeFocused()
    await day.getByRole('button', { name: /Cover 09:00–10:00/ }).click()
    const picker = day.getByLabel('Team member for 09:00–10:00')
    await expect(picker).toBeFocused()
    await picker.selectOption('leah')
    await expect(day.getByRole('button', { name: 'Edit shift' })).toBeInViewport({ ratio: 1 })
    await capture(page, 'choice')
    await day.getByRole('button', { name: 'Edit shift' }).click()
    const editor = page.getByRole('dialog', { name: 'Adjust hours for a date' })
    await expect(editor.getByLabel('Date', { exact: true })).toHaveValue(sunday)
    await expect(editor.getByLabel('Shift starts')).toHaveValue('10:00')
    await capture(page, 'shift', true)
    await editor.getByLabel('Shift starts').fill('09:00')
    await editor.getByLabel('Shift ends').fill('13:00')
    await editor.getByRole('button', { name: 'Save shift' }).click()
    await expect(editor.getByRole('status')).toHaveText(/Shift saved for Sunday/)
    if (!refresh) await expect(page.locator('.coverage-summary [role="status"]')).toHaveText('All opening hours covered')
    await page.keyboard.press('Escape')
    await expect(day.getByRole('heading')).toBeFocused()
    if (refresh) {
      await expect(panel.getByRole('status')).toHaveText('2 coverage gaps')
      refresh.resolve()
    }
    await expect(panel.getByRole('status')).toHaveText('All opening hours covered')
    await expect(day.getByRole('heading')).toBeFocused()
    await expect(day.getByText('Fully covered')).toBeVisible()
    expect(writes).toEqual([{ start: '09:00:00', end: '13:00:00', breakStart: null, breakEnd: null }])
    await capture(page, 'resolved')
  })
}

test('service and week controls update coverage and qualified choices', async ({ page }) => {
  await fixture(page)
  await page.goto('/app/staff?view=coverage')
  const day = lastDay(page)
  const panel = coverage(page)
  await panel.getByLabel('Service', { exact: true }).selectOption('colour')
  await expect(panel.getByRole('status')).toHaveText('1 coverage gap')
  await expect(day.getByText('No staff scheduled')).toBeVisible()
  await day.getByRole('button', { name: /Cover 09:00–13:00/ }).click()
  const picker = day.getByLabel('Team member for 09:00–13:00')
  await expect(picker).toHaveValue('amara')
  await expect(picker.getByRole('option', { name: 'Leah Mohale' })).toHaveCount(0)
  await panel.getByRole('button', { name: 'Next week' }).click()
  await expect(day.getByText('Closed', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'This week' }).click()
  await expect(panel.getByRole('status')).toHaveText('1 coverage gap')
  await page.getByRole('link', { name: 'Team members' }).click()
  await expect(page.getByRole('heading', { name: 'Leah Mohale' })).toBeVisible()
})

test('reception retains the Team page without coverage controls', async ({ page }) => {
  await fixture(page, 'Receptionist')
  await page.goto('/app/staff?view=coverage')
  await expect(page.getByRole('heading', { name: 'Leah Mohale' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Weekly coverage' })).toHaveCount(0)
  await expect(coverage(page)).toHaveCount(0)
})
