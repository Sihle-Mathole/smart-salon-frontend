import { expect, test, type Page } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
const token = 'B'.repeat(64)
const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(8, 0, 0, 0)
const next = new Date(start.getTime() + 86400000).toISOString()
const baseBooking = { reference: 'SS-SYNTHETIC-BOOKING', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', address: '24 Example Street, Johannesburg', phone: '+27820000000', serviceName: 'Wash and style', staffName: 'Synthetic stylist', start: start.toISOString(), end: new Date(start.getTime() + 3600000).toISOString(), price: 250, status: 'Confirmed', version: 1, canChange: true, canReschedule: true, changeUntil: new Date(start.getTime() - 86400000).toISOString(), changeHours: 24, policy: 'Cancel or reschedule online at least 24 hours before the appointment. New times must also be at least 24 hours away.' }
async function fixture(page: Page, options: { invalid?: boolean; network?: boolean; empty?: boolean; conflict?: boolean; closed?: boolean; long?: boolean; deadline?: boolean; midnight?: boolean } = {}) {
  const state = { booking: { ...baseBooking }, networkDown: options.network ?? false, availability: 0, changes: 0 }
  if (options.closed) { state.booking.canChange = false; state.booking.canReschedule = false }
  if (options.long) { state.booking.salonName = 'Synthetic studio with a very long salon name for wrapping'; state.booking.address = 'LongAddressWithoutSpaces'.repeat(8); state.booking.serviceName = 'LongServiceName'.repeat(8); state.booking.staffName = 'LongStylistName'.repeat(6) }
  if (options.deadline) state.booking.changeUntil = new Date(Date.now() + 1600).toISOString()
  if (options.midnight) {
    const late = new Date(start); late.setUTCHours(22)
    state.booking.start = late.toISOString(); state.booking.end = new Date(late.getTime() + 3600000).toISOString()
    state.booking.changeUntil = new Date(late.getTime() - 86400000).toISOString()
  }
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ status: 401, json: {} })
    expect(path.startsWith('/api/public/booking-management/')).toBeTruthy()
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON().token).toBe(token)
    expect(route.request().headers().authorization).toBeUndefined()
    expect(route.request().url()).not.toContain(token)
    if (options.invalid) return route.fulfill({ status: 404, json: { title: 'This booking link is invalid or has expired. Open the latest booking email or contact the salon.' } })
    if (state.networkDown) return route.fulfill({ status: 503, json: { title: 'Unable to load your booking. Try again.' } })
    if (path.endsWith('/view')) return route.fulfill({ json: state.booking })
    if (path.endsWith('/availability')) { state.availability++; return route.fulfill({ json: options.empty ? [] : [{ start: route.request().postDataJSON().date + 'T08:00:00.000Z', staffId: '11111111-2222-3333-4444-555555555555', staffName: 'Synthetic stylist' }] }) }
    if (path.endsWith('/reschedule')) {
      state.changes++
      if (options.conflict) return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Please choose another slot.' } })
      const newStart = route.request().postDataJSON().start
      state.booking = { ...state.booking, start: newStart, end: new Date(Date.parse(newStart) + 3600000).toISOString(), changeUntil: new Date(Date.parse(newStart) - 86400000).toISOString(), version: 2 }
      return route.fulfill({ json: state.booking })
    }
    if (path.endsWith('/cancel')) { state.changes++; state.booking = { ...state.booking, status: 'Cancelled', canChange: false, canReschedule: false, version: 3 }; return route.fulfill({ json: state.booking }) }
    if (path.endsWith('/calendar')) return route.fulfill({ json: { fileName: 'smart-salon-appointment.ics', content: 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n' } })
    throw new Error(`Unhandled API request ${path}`)
  })
  return state
}
async function open(page: Page) { await page.goto('/manage-booking#token=' + token); await expect(page.getByRole('heading', { name: 'Your appointment.', exact: true })).toBeVisible() }
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1) }
async function capture(page: Page, name: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/manage-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }

test('client can reschedule, download calendar and confirm cancellation across sizes', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await open(page)
    await expect(page).toHaveURL(/\/manage-booking$/); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'view')
    await page.getByRole('button', { name: 'Reschedule appointment' }).click()
    await expect(page.getByRole('heading', { name: 'Find a new time.' })).toBeFocused()
    await page.getByLabel('New appointment date').fill(next.slice(0, 10))
    await expect(page.getByRole('button', { name: '08:00 SAST Synthetic stylist' })).toHaveCount(0)
    const slot = page.getByRole('group', { name: 'Available new appointment times' }).getByRole('button').first()
    await slot.click(); await expect(page.getByRole('status')).toContainText('New appointment:'); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'reschedule')
    await page.getByRole('button', { name: 'Confirm new time' }).click(); await expect(page.getByRole('status')).toContainText('rescheduled'); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'rescheduled')
    const downloadEvent = page.waitForEvent('download'); await page.getByRole('button', { name: 'Add to calendar' }).click(); const download = await downloadEvent
    expect(download.suggestedFilename()).toBe('smart-salon-appointment.ics'); expect(await readFile((await download.path())!, 'utf8')).toContain('BEGIN:VCALENDAR')
    await page.getByRole('button', { name: 'Cancel appointment', exact: true }).click(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'cancel')
    await page.getByRole('button', { name: 'Keep appointment' }).click(); expect(state.changes).toBe(1)
    await page.getByRole('button', { name: 'Cancel appointment', exact: true }).click(); await page.getByRole('button', { name: 'Yes, cancel appointment' }).click()
    await expect(page.getByRole('status')).toContainText('cancelled'); await expect(page.getByRole('button', { name: 'Add to calendar' })).toHaveCount(0); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'cancelled')
    expect(state.changes).toBe(2)
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]); expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([])
    await page.reload(); await expect(page.getByRole('heading', { name: 'Open your private email link' })).toBeVisible()
  }
})
test('closed policy, long content, invalid links and network recovery stay usable', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); await fixture(page, { closed: true, long: true }); await page.setViewportSize({ width, height: 900 }); await open(page)
    await expect(page.getByText('Online changes are closed for this appointment.', { exact: false })).toBeVisible(); await expect(page.getByRole('button', { name: 'Reschedule appointment' })).toHaveCount(0); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'closed')
  }
  await page.unrouteAll(); await fixture(page, { invalid: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/manage-booking#token=' + token)
  await expect(page.getByRole('alert')).toContainText('invalid or has expired'); await capture(page, 'invalid')
  await page.unrouteAll(); const state = await fixture(page, { network: true }); await page.goto('/manage-booking#token=' + token)
  await expect(page.getByRole('alert')).toContainText('Unable to load'); await capture(page, 'network-error')
  state.networkDown = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'Your appointment.', exact: true })).toBeVisible()
})
test('empty availability and stale slots provide recovery without submitting twice', async ({ page }) => {
  await fixture(page, { empty: true }); await open(page); await page.getByRole('button', { name: 'Reschedule appointment' }).click()
  await expect(page.getByRole('heading', { name: 'No available times' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Confirm new time' })).toBeDisabled()
  await page.unrouteAll(); const state = await fixture(page, { conflict: true }); await open(page); await page.getByRole('button', { name: 'Reschedule appointment' }).click()
  await page.getByRole('group', { name: 'Available new appointment times' }).getByRole('button').first().click(); await page.getByRole('button', { name: 'Confirm new time' }).click()
  await expect(page.getByRole('alert')).toContainText('no longer available'); await expect(page.getByRole('button', { name: 'Confirm new time' })).toBeDisabled()
  await page.getByRole('button', { name: 'Reload available times' }).click(); await expect(page.getByRole('group', { name: 'Available new appointment times' })).toBeVisible(); expect(state.changes).toBe(1)
  await page.getByRole('button', { name: 'Back to booking' }).click(); await page.getByRole('button', { name: 'Refresh booking' }).click(); await expect(page.getByRole('heading', { name: 'Your appointment.', exact: true })).toBeVisible()
})
test('notice deadline closes editing while the page is open', async ({ page }) => {
  await fixture(page, { deadline: true }); await open(page); await page.getByRole('button', { name: 'Reschedule appointment' }).click()
  await expect(page.getByRole('heading', { name: 'Your appointment.', exact: true })).toBeVisible({ timeout: 5000 })
  await expect(page.getByRole('button', { name: 'Confirm new time' })).toHaveCount(0)
})

test('rescheduling uses the SAST date for appointments crossing UTC midnight', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); const state = await fixture(page, { midnight: true }); await page.setViewportSize({ width, height: 900 }); await open(page)
    await page.getByRole('button', { name: 'Reschedule appointment' }).click()
    const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(state.booking.start))
    expect(localDate).not.toBe(state.booking.start.slice(0, 10))
    await expect(page.getByLabel('New appointment date')).toHaveValue(localDate)
    await expect(page.getByRole('group', { name: 'Available new appointment times' })).toBeVisible(); await fits(page); await capture(page, 'sast-date')
  }
})

test('owner can save notice settings, recover a failure and use the form on phones', async ({ page }) => {
  const preferences = { enabled: true, hours: 24 }; let fail = true
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic-owner', name: 'Synthetic owner', role: 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null, expiresAt: new Date(Date.now() + 600000).toISOString() } })
    if (path === '/api/salon/booking-management/settings') {
      if (route.request().method() === 'PUT') {
        if (fail) { fail = false; return route.fulfill({ status: 503, json: { title: 'Settings could not be saved. Try again.' } }) }
        Object.assign(preferences, route.request().postDataJSON()); return route.fulfill({ status: 204 })
      }
      return route.fulfill({ json: preferences })
    }
    expect(route.request().method()).toBe('GET')
    if (path === '/api/salon/settings') return route.fulfill({ json: { name: 'Synthetic Studio', slug: 'synthetic-studio', description: '', address: '', phone: '+27820000000', email: 'salon@example.test', logoUrl: null, timeZone: 'Africa/Johannesburg', accentColor: '#245849', hours: [] } })
    if (path === '/api/salon/notifications/settings') return route.fulfill({ json: { bookingEmailsEnabled: true, remindersEnabled: true, reminderHours: 24, deliveryMode: 'Preview' } })
    if (/\/(staff-schedules|owner-summaries)\/settings$/.test(path)) return route.fulfill({ json: { enabled: true, sendAt: '08:00', timeZone: 'Africa/Johannesburg', deliveryMode: 'Preview' } })
    if (path === '/api/salon/follow-ups/settings') return route.fulfill({ json: { enabled: true, delayHours: 24, message: 'Thank you.', feedbackUrl: null, deliveryMode: 'Preview' } })
    if (/\/(history|members|invitations)$/.test(path)) return route.fulfill({ json: [] })
    throw new Error(`Unexpected settings request ${path}`)
  })
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/app/settings')
    const section = page.getByRole('region', { name: 'Client booking changes' })
    await expect(section.getByLabel('Notice required (hours)')).toHaveValue(String(preferences.hours)); await fits(page)
    await capture(page, 'settings-page')
    await section.scrollIntoViewIfNeeded(); await section.screenshot({ path: `.impeccable/review/manage-settings-${width}.png`, animations: 'disabled' })
    if (width === 390) {
      await section.getByLabel('Notice required (hours)').fill('2'); await section.getByRole('button', { name: 'Save booking change settings' }).click()
      await expect(section.getByRole('alert')).toContainText('could not be saved')
      await section.getByRole('button', { name: 'Save booking change settings' }).click(); await expect(section.getByRole('status')).toContainText('saved'); expect(preferences.hours).toBe(2)
    }
  }
})
