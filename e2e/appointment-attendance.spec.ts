import { expect, test, type Page } from '@playwright/test'
import type { Appointment, Role } from '../src/lib/types'

const date = '2026-11-23'
const arrival = date + 'T13:00:00+02:00'
const client = 'Synthetic Client With A Long Name'

function visits(): Appointment[] {
  return [
    { id: 'new', customerName: client, start: date + 'T13:15:00+02:00', checkedInAt: null },
    { id: 'later-arrival', customerName: 'Second Arrival', start: date + 'T13:20:00+02:00', checkedInAt: date + 'T12:55:00+02:00' },
    { id: 'earlier-arrival', customerName: 'First Arrival', start: date + 'T13:30:00+02:00', checkedInAt: date + 'T12:48:00+02:00' },
  ].map(row => ({
    ...row, reference: 'SS-' + row.id, status: 'Confirmed', serviceName: 'Wash and style',
    end: date + 'T14:00:00+02:00', staffName: row.id === 'new' ? 'Leah Mohale' : 'Morgan Dube',
    staffId: row.id === 'new' ? 'leah' : 'morgan', serviceId: 'wash', staffColor: '#245849', price: 300,
    mobile: null, serviceStartedAt: null,
  }))
}

async function fixture(page: Page, records: Appointment[], role: Role) {
  await page.clock.install({ time: new Date(arrival) })
  const state = { fail: false }
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: role === 'Stylist' ? 'leah' : null,
    } })
    if (pathname === '/api/salon/appointments') {
      if (state.fail) return route.fulfill({ status: 503, json: { title: 'The diary is temporarily unavailable.' } })
      const visible = role === 'Stylist' ? records.filter(visit => visit.staffId === 'leah')
        .map(visit => ({ ...visit, price: null })) : records
      return route.fulfill({ json: searchParams.get('from') === date ? visible : [] })
    }
    const [, id, action] = pathname.match(/^\/api\/salon\/appointments\/([^/]+)\/(check-in|start-service|status)$/) ?? []
    const record = records.find(visit => visit.id === id)
    if (record && action === 'status') {
      record.status = request.postDataJSON().status
      return route.fulfill({ status: 204 })
    }
    if (record && action) {
      if (action === 'check-in') record.checkedInAt = arrival
      if (action === 'start-service') record.serviceStartedAt = arrival
      return route.fulfill({ json: { checkedInAt: record.checkedInAt, serviceStartedAt: record.serviceStartedAt } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE_APPOINTMENT_ATTENDANCE) return
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({
    path: `.impeccable/review/attendance-${name}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled',
  })
}

for (const width of [320, 768, 1440]) {
  test(`live arrivals flow from front desk to stylist at ${width}px`, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: 900 })
    const records = visits()
    await fixture(page, records, width === 1440 ? 'Owner' : 'Receptionist')
    const stylist = await browser.newPage({ viewport: { width, height: 900 } })
    await fixture(stylist, records, 'Stylist')
    await stylist.goto('/app/appointments?view=waiting-now')
    await expect(stylist.getByText('None of your clients are waiting.')).toBeVisible({ timeout: 15_000 })

    await page.goto('/app/appointments')
    await page.getByRole('button', { name: `Manage ${client}'s appointment` }).click()
    const details = page.getByRole('dialog', { name: 'Appointment details' })
    await expect(details.getByRole('button', { name: 'Check in' })).toBeVisible()
    await expect(details.getByRole('button', { name: 'Update status' })).toBeDisabled()
    await capture(page, 'check-in')
    await details.getByRole('button', { name: 'Check in' }).click()
    await expect(details.getByRole('heading', { name: 'Visit progress' })).toBeFocused()
    await expect(details.getByRole('button', { name: 'Start service' })).toBeVisible()
    await details.getByRole('button', { name: 'Close dialog' }).click()

    await page.getByRole('button', { name: 'Waiting now' }).click()
    const queue = page.getByRole('region', { name: 'Clients waiting now' })
    const rows = queue.getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(0)).toContainText('First Arrival')
    await expect(rows.nth(0)).toContainText('Waiting · 12 min')
    await expect(rows.nth(1)).toContainText('Second Arrival')
    await expect(rows.nth(2)).toContainText(client)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'queue')
    await page.clock.fastForward(60_000)
    await expect(rows.nth(0)).toContainText('Waiting · 13 min')

    await stylist.clock.fastForward(15_000)
    const assigned = stylist.getByRole('region', { name: 'Clients waiting now' })
    await expect(assigned.getByRole('listitem')).toHaveCount(1)
    const review = assigned.getByRole('button', { name: new RegExp(`Review ${client}`) })
    await review.focus()
    await review.press('Enter')
    const stylistDetails = stylist.getByRole('dialog', { name: 'Appointment details' })
    await expect(stylistDetails.getByRole('button', { name: 'Check in' })).toHaveCount(0)
    await stylistDetails.getByRole('button', { name: 'Start service' }).click()
    await expect(stylistDetails.getByText('In service', { exact: true })).toBeVisible()
    await expect(stylistDetails.getByText('Service started', { exact: true })).toBeVisible()
    await expect(stylistDetails.getByRole('combobox')).toHaveCount(0)
    await capture(stylist, 'in-service')
    await stylistDetails.getByRole('button', { name: 'Close dialog' }).click()
    await expect(stylist.getByRole('heading', { name: 'Clients waiting now' })).toBeFocused()
    await expect(assigned.getByRole('listitem')).toHaveCount(0)

    await page.clock.fastForward(15_000)
    await expect(rows).toHaveCount(2)
    await page.getByRole('button', { name: 'By date' }).click()
    await expect(page.getByRole('row').filter({ hasText: client }).getByText('In service')).toBeVisible()
    await page.getByRole('link', { name: 'Calendar view' }).click()
    const calendarVisit = page.getByRole('button').filter({ hasText: client })
    await expect(calendarVisit.getByText('In service')).toBeVisible()
    await calendarVisit.click()
    await expect(details.getByLabel('Next outcome')).toHaveValue('Completed')
    await expect(details.getByRole('button', { name: 'Reschedule appointment' })).toHaveCount(0)
    await capture(page, 'frontdesk-service')
    await details.getByRole('button', { name: 'Close dialog' }).click()
    await stylist.getByRole('button', { name: 'By date' }).click()
    await stylist.getByRole('button', { name: `Manage ${client}'s appointment` }).click()
    await stylistDetails.getByRole('button', { name: 'Complete appointment' }).click()
    await expect(stylistDetails.getByText('Completed', { exact: true })).toBeVisible()
    await page.clock.fastForward(15_000)
    await expect(calendarVisit.getByText('Completed')).toBeVisible()
    await stylist.close()
  })
}

test('waiting list recovers from a read failure and explains the empty state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, [], 'Receptionist')
  state.fail = true
  await page.goto('/app/appointments?view=waiting-now')
  await expect(page.getByRole('alert')).toContainText('The diary is temporarily unavailable.')
  await capture(page, 'error')
  state.fail = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText(/No checked-in appointments are waiting/)).toBeVisible()
  await capture(page, 'empty')
})
