import { expect, test, type Page } from '@playwright/test'
import type { RecurringPattern } from '../src/lib/recurring-booking'
import { longDate, shiftDate, today } from '../src/lib/format'

const path = '/api/salon/appointments/recurring'
const firstDay = shiftDate(today(), 2)
const at = (date: string, time = '10:00') => `${date}T${time}:00+02:00`

async function fixture(page: Page) {
  const state = { submissions: [] as { requestId: string; pattern: RecurringPattern }[] }
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic staff', role: 'Receptionist',
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio',
    } })
    if (pathname === '/api/public/salons/synthetic-studio') return route.fulfill({ json: {
      name: 'Synthetic Studio', services: [{ id: 'haircut', name: 'Wash and style', category: 'Hair', durationMinutes: 60, price: 350 }],
      staff: [{ id: 'stylist', name: 'Ava Nkosi', serviceIds: ['haircut'] }], hours: [],
    } })
    if (pathname.endsWith('/availability')) {
      const date = searchParams.get('date')!
      if (date === shiftDate(firstDay, 14)) return route.fulfill({ json: [] })
      return route.fulfill({ json: [at(date), at(date, '11:00')].map(start =>
        ({ start, staffId: 'stylist', staffName: 'Ava Nkosi' })) })
    }
    if (pathname === path + '/preview') {
      const pattern: RecurringPattern = request.postDataJSON()
      return route.fulfill({ json: Array.from({ length: pattern.visitCount }, (_, index) => ({
        start: pattern.replacements[index] ?? at(shiftDate(firstDay, index * pattern.intervalWeeks * 7)),
        available: !!pattern.replacements[index] || (index !== 1 && (index !== 0 || !state.submissions.length)),
      })) })
    }
    if (pathname === path) {
      state.submissions.push(request.postDataJSON())
      if (state.submissions.length === 1)
        return route.fulfill({ status: 409, json: { title: 'Visit 1 is unavailable.' } })
      const pattern = state.submissions[1].pattern
      return route.fulfill({ json: [pattern.replacements[0], pattern.replacements[1], at(shiftDate(firstDay, 28))].map((start, index) =>
        ({ start, reference: `SS-TEST-${index}` })) })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string, width: number) {
  if (!process.env.CAPTURE_RECURRING_BOOKING) return
  await page.evaluate(async () => { await document.fonts.ready })
  await page.screenshot({ path: `.impeccable/review/recurring-${state}-${width}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`reception resolves repeat visits and safely retries confirmation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await page.goto('/app/appointments')
    await page.getByRole('button', { name: 'New appointment' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /Wash and style/ }).click()
    await dialog.getByRole('button', { name: 'Find a time' }).click()
    await dialog.getByLabel('Repeat this appointment').check()
    await expect(dialog.getByRole('button', { name: 'Review repeat visits' })).toBeDisabled()
    await dialog.getByLabel('Your preferred specialist').selectOption('stylist')
    await dialog.getByLabel('Appointment date').fill(firstDay)
    await dialog.getByRole('button', { name: '10:00', exact: true }).click()
    await dialog.getByLabel('Repeat every').selectOption('2')
    await dialog.getByLabel('Number of visits').selectOption('3')
    await capture(page, 'options', width)
    await dialog.getByRole('button', { name: 'Review repeat visits' }).click()
    await expect(dialog.getByText('1 visit needs a different time.')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Client details' })).toBeDisabled()
    await capture(page, 'conflict', width)

    const secondVisit = dialog.getByRole('button', { name: 'Change time for visit 2' })
    await secondVisit.click()
    await expect(dialog.getByRole('button', { name: 'Close editor for visit 2' })).toBeVisible()
    await expect(dialog.getByText('No times on this date. Choose another date.')).toBeVisible()
    const alternateDay = shiftDate(firstDay, 15)
    await dialog.getByLabel('New date for visit 2').fill(alternateDay)
    await expect(dialog.getByRole('group', { name: 'Available times for visit 2' })).toBeVisible()
    await capture(page, 'replacement', width)
    await dialog.getByRole('button', { name: '11:00', exact: true }).click()
    await expect(secondVisit).toBeFocused()
    await expect(dialog.getByText('All 3 visits are available.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Client details' }).click()
    await dialog.getByLabel('Full name').fill('Synthetic Client')
    await dialog.getByLabel('Mobile number').fill('0820000977')
    await dialog.getByLabel(/The client agrees/).check()
    await capture(page, 'details', width)
    await expect(dialog).toHaveJSProperty('scrollWidth', await dialog.evaluate(element => element.clientWidth))
    await dialog.getByRole('button', { name: 'Confirm 3 visits' }).click()

    await expect(dialog.getByText('Visit 1 is unavailable.')).toBeVisible()
    const lastVisit = dialog.getByRole('list', { name: 'Repeat visits' }).getByRole('listitem').last()
    await dialog.getByRole('button', { name: 'Change time for visit 1' }).click()
    await expect(dialog.getByRole('button', { name: 'Close editor for visit 1' })).toBeVisible()
    await dialog.getByRole('button', { name: '11:00', exact: true }).click()
    await expect(dialog.getByText('All 3 visits are available.')).toBeVisible()
    await expect(lastVisit.getByText(longDate(shiftDate(firstDay, 28)), { exact: true })).toBeVisible()
    await expect(lastVisit.getByText('10:00', { exact: true })).toBeVisible()
    await capture(page, 'first-replaced', width)
    await dialog.getByRole('button', { name: 'Client details' }).click()
    await expect(dialog.getByLabel('Full name')).toHaveValue('Synthetic Client')
    await dialog.getByRole('button', { name: 'Confirm 3 visits' }).click()
    await expect(page.getByText('3 appointments confirmed.')).toBeVisible()
    await expect(page.getByLabel('Diary date')).toHaveValue(firstDay)
    expect(state.submissions[1].requestId).toBe(state.submissions[0].requestId)
    expect(state.submissions[1].pattern.replacements).toEqual({ 0: at(firstDay, '11:00'), 1: at(alternateDay, '11:00') })
  })
}
