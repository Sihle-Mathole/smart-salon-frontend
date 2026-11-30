import { expect, test, type Page } from '@playwright/test'
import { longDate, shiftDate, today } from '../src/lib/format'
import type { Appointment, Role } from '../src/lib/types'

const day = today()
const yesterday = shiftDate(day, -1)
const tomorrow = shiftDate(day, 1)
const client = 'Synthetic Client'
const visit: Appointment = {
  id: 'visit', reference: 'SS-VISIT', customerName: client, mobile: '0820000011', serviceName: 'Colour touch-up',
  serviceId: 'colour', staffId: 'mia', staffName: 'Mia Dlamini', staffColor: '#245849',
  start: day + 'T16:00:00+02:00', end: day + 'T17:00:00+02:00', price: 650, status: 'Confirmed',
}
const path = '/api/salon/appointments/visit'
const before = tomorrow + 'T10:15:00+02:00'
const move = { sequence: 3, recordedAt: day + 'T11:32:00+02:00', kind: 'Rescheduled', source: 'BookingLink',
  actorName: null, status: 'Confirmed', previousStart: before, previousStylist: 'Leah Mohale', start: visit.start, stylist: visit.staffName }
const confirmed = { sequence: 2, recordedAt: yesterday + 'T09:00:00+02:00', kind: 'Confirmed', source: 'Staff',
  actorName: 'Aaliyah Mokoena', status: 'Confirmed' }
const booked = { sequence: 1, recordedAt: yesterday + 'T08:00:00+02:00', kind: 'Booked', source: 'OnlineBooking',
  actorName: null, status: 'Pending', start: before, stylist: 'Leah Mohale' }

async function fixture(page: Page, role: Role, empty = false) {
  const state = { visit: { ...visit }, requests: [] as (string | null)[], failed: false, olderFailed: false, cancelled: false,
    pending: null as Promise<void> | null }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: role === 'Stylist' ? visit.staffId : null,
    } })
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: [
      role === 'Stylist' ? { ...state.visit, price: null, mobile: null } : state.visit,
    ] })
    if (pathname === path + '/status' && request.method() === 'PUT') {
      expect(request.postDataJSON().status).toBe('Cancelled')
      state.cancelled = true
      state.visit.status = 'Cancelled'
      return route.fulfill({ status: 204 })
    }
    if (pathname === path + '/activity') {
      const cursor = searchParams.get('before')
      state.requests.push(cursor)
      if (state.pending) await state.pending
      if (cursor && state.olderFailed) return route.fulfill({ status: 503, json: { title: 'Temporary activity error.' } })
      if (state.failed) return route.fulfill({ status: 503, json: { title: 'Activity is temporarily unavailable.' } })
      if (empty) return route.fulfill({ json: { entries: [], nextBefore: null } })
      const cancelled = { sequence: 4, recordedAt: day + 'T12:00:00+02:00', kind: 'Cancelled', status: 'Cancelled',
        source: 'Staff', actorName: 'Aaliyah Mokoena' }
      return route.fulfill({ json: {
        entries: cursor ? [booked] : state.cancelled ? [cancelled, move, confirmed] : [move, confirmed], nextBefore: cursor ? null : 2,
      } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function openVisit(page: Page) {
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: `Manage ${client}'s appointment` }).click()
  return page.getByRole('dialog', { name: 'Appointment details' })
}

async function capture(page: Page, state: string) {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  if (!process.env.CAPTURE_APPOINTMENT_ACTIVITY) return
  await page.screenshot({ path: `.impeccable/review/appointment-activity-${state}-${width}.png`,
    fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`front desk sees the source, prior slot and new slot at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 1440 ? 'Owner' : 'Receptionist')
    const dialog = await openVisit(page)
    const trigger = dialog.getByRole('button', { name: 'Activity timeline', exact: true })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(state.requests).toHaveLength(0)
    await trigger.press('Enter')
    const timeline = dialog.getByRole('region', { name: 'Appointment activity' })
    const events = timeline.getByRole('listitem')
    await expect(events).toHaveCount(2)
    await expect(events.first()).toContainText('Rescheduled')
    await expect(events.first()).toContainText('Client via booking link')
    await expect(events.first()).toContainText('11:32 SAST')
    await expect(events.first().getByText('Previous', { exact: true })).toBeVisible()
    await expect(events.first().getByText('New', { exact: true })).toBeVisible()
    await expect(events.first()).toContainText(longDate(before))
    await expect(events.first()).toContainText('10:15 SAST')
    await expect(events.first()).toContainText('Leah Mohale')
    await expect(events.first()).toContainText(longDate(visit.start))
    await expect(events.first()).toContainText('16:00 SAST')
    await expect(events.first()).toContainText(visit.staffName)
    await expect(events.nth(1)).toContainText('Aaliyah Mokoena')
    await timeline.getByText('Rescheduled', { exact: true }).scrollIntoViewIfNeeded()
    await capture(page, 'timeline')
    if (width === 320) {
      const comparedTimes = events.first().locator('.appointment-activity-slot-time')
      await expect(comparedTimes.nth(0)).toHaveCSS('flex-direction', 'column')
      await expect(comparedTimes.nth(1)).toHaveCSS('flex-direction', 'column')
      await expect(comparedTimes.first().getByText('10:15 SAST')).toHaveCSS('white-space', 'nowrap')
      state.olderFailed = true
      const older = timeline.getByRole('button', { name: 'Load older activity' })
      let release = () => {}
      state.pending = new Promise<void>(resolve => { release = resolve })
      await older.press('Enter')
      await expect(timeline).toBeFocused()
      release()
      await expect(timeline.getByRole('alert')).toContainText('Couldn’t load older activity')
      await expect(older).toBeFocused()
      await expect(events).toHaveCount(2)
      state.olderFailed = false
      await older.press('Enter')
      await expect(events).toHaveCount(3)
      await expect(events.last()).toContainText('Client via online booking')
      await expect(events.last()).toBeFocused()
      expect(state.requests).toEqual([null, '2', '2'])
      await capture(page, 'older')
    }
    if (width === 1440) {
      await dialog.getByLabel('Appointment status').selectOption('Cancelled')
      await dialog.getByRole('button', { name: 'Update status' }).click()
      await expect(events.first()).toContainText('Cancelled')
      await expect(events.first()).toContainText('Aaliyah Mokoena')
    }
  })
}

test('an older booking can retry a failed request and show a clear empty timeline', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const state = await fixture(page, 'Receptionist', true)
  state.failed = true
  const dialog = await openVisit(page)
  await dialog.getByRole('button', { name: 'Activity timeline', exact: true }).click()
  const activity = dialog.getByRole('region', { name: 'Appointment activity' })
  await expect(activity.getByRole('alert')).toContainText('Activity is temporarily unavailable.')
  await capture(page, 'retry')
  state.failed = false
  let release = () => {}
  state.pending = new Promise<void>(resolve => { release = resolve })
  await activity.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(activity).toBeFocused()
  release()
  await expect(activity.getByRole('status')).toContainText('Future booking changes will appear here.')
  await expect(activity.getByRole('status')).toBeFocused()
  await capture(page, 'empty')
})

test('stylist can review the appointment without requesting staff activity', async ({ page }) => {
  const state = await fixture(page, 'Stylist')
  const dialog = await openVisit(page)
  await expect(dialog.getByText(visit.serviceName)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Activity timeline', exact: true })).toHaveCount(0)
  expect(state.requests).toHaveLength(0)
})
