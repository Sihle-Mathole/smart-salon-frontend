import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const token = 'C'.repeat(64)
const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(8, 0, 0, 0)
const date = start.toISOString().slice(0, 10)
const entry = { id: 'request-1', name: 'Fictional Client', mobile: '+27820000001', email: 'fictional@example.test', serviceId: 'service-1', serviceName: 'Wash and style', preferredStaffId: null, preferredStaffName: null, from: date, to: date, earliest: '09:00:00', latest: '18:00:00', createdAt: new Date().toISOString(), state: 'Waiting', offer: null as null | Record<string, unknown> }
const publicOffer = { salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', address: '24 Example Street, Johannesburg', phone: '+27820000000', serviceName: 'Wash and style', staffName: 'Synthetic stylist', start: start.toISOString(), end: new Date(start.getTime() + 3600000).toISOString(), price: 250, expiresAt: new Date(Date.now() + 3600000).toISOString(), state: 'Pending', canAccept: true, booking: null as null | Record<string, unknown> }
async function capture(page: Page, state: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/waitlist-${state}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function staffFixture(page: Page, options: { empty?: boolean; emptySlots?: boolean; failOffer?: boolean; failSettings?: boolean; role?: string } = {}) {
  const state = { rows: options.empty ? [] : [{ ...entry }], failOffer: options.failOffer ?? false, failSettings: options.failSettings ?? false, settings: { enabled: true, offerMinutes: 60, automationEnabled: false }, sent: 0 }
  await page.route('**/api/**', async route => {
    const request = route.request(); const path = new URL(request.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
    if (path === '/api/salon/services') return route.fulfill({ json: [{ id: 'service-1', name: 'Wash and style', price: 250, durationMinutes: 60, active: true }] })
    if (path === '/api/salon/staff') return route.fulfill({ json: [{ id: 'staff-1', name: 'Synthetic stylist', serviceIds: ['service-1'], active: true }] })
    if (path === '/api/salon/waitlist/settings') {
      if (request.method() === 'PUT') {
        if (state.failSettings) { state.failSettings = false; return route.fulfill({ status: 503, json: { title: 'Unable to save. Try again.' } }) }
        state.settings = request.postDataJSON(); if (!state.settings.enabled) state.rows = state.rows.map(x => ({ ...x, state: 'Waiting' })); return route.fulfill({ status: 204 })
      }
      return route.fulfill({ json: state.settings })
    }
    if (path === '/api/salon/waitlist') {
      if (request.method() === 'POST') { state.rows.push({ ...entry, ...request.postDataJSON(), id: 'request-added' }); return route.fulfill({ json: state.rows.at(-1) }) }
      return route.fulfill({ json: state.rows })
    }
    if (path.endsWith('/availability')) {
      const slot = state.rows[0]?.offer?.state === 'Declined' ? new Date(start.getTime() + 3600000) : start
      return route.fulfill({ json: options.emptySlots ? [] : [{ start: slot.toISOString(), staffId: 'staff-1', staffName: 'Synthetic stylist' }] })
    }
    if (path.endsWith('/offers')) {
      if (state.failOffer) { state.failOffer = false; return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Choose another slot.' } }) }
      state.sent++; state.rows = state.rows.map(x => ({ ...x, state: 'Offered', offer: { id: 'offer-1', ...publicOffer, delivery: 'Queued' } })); return route.fulfill({ json: state.rows[0] })
    }
    if (request.method() === 'DELETE') { state.rows = state.rows.map(x => ({ ...x, state: 'Removed' })); return route.fulfill({ status: 204 }) }
    if (path.endsWith('/withdraw')) { state.rows = state.rows.map(x => ({ ...x, state: 'Waiting', offer: { ...x.offer, state: 'Revoked', delivery: 'Closed' } })); return route.fulfill({ status: 204 }) }
    // Keep any incidental diary request entirely synthetic.
    if (path === '/api/salon/appointments') return route.fulfill({ json: [] })
    throw new Error(`Unexpected synthetic request ${path}`)
  })
  return state
}
async function offerFixture(page: Page, options: { closed?: boolean; long?: boolean; network?: boolean; conflict?: boolean; declinedResponseLost?: boolean; invalid?: boolean; deadline?: boolean } = {}) {
  const state = { offer: { ...publicOffer }, network: options.network ?? false, accepted: 0, declines: 0 }
  if (options.closed) { state.offer.state = 'Expired'; state.offer.canAccept = false }
  if (options.long) { state.offer.serviceName = 'LongServiceWithoutSpaces'.repeat(5); state.offer.staffName = 'LongStylistWithoutSpaces'.repeat(4); state.offer.address = 'LongAddressWithoutSpaces'.repeat(6) }
  if (options.deadline) state.offer.expiresAt = new Date(Date.now() + 2000).toISOString()
  await page.route('**/api/**', async route => {
    const request = route.request(); const path = new URL(request.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ status: 401, json: {} })
    expect(path.startsWith('/api/public/waitlist-offers/')).toBeTruthy(); expect(request.method()).toBe('POST'); expect(request.postDataJSON().token).toBe(token); expect(request.url()).not.toContain(token); expect(request.headers().authorization).toBeUndefined()
    if (options.invalid) return route.fulfill({ status: 404, json: { title: 'This offer link is invalid or no longer available.' } })
    if (state.network) return route.abort('failed')
    if (path.endsWith('/accept')) {
      if (options.conflict) { state.offer = { ...state.offer, canAccept: false, state: 'Unavailable' }; return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Please contact the salon.' } }) }
      state.accepted++; state.offer = { ...state.offer, canAccept: false, state: 'Accepted', booking: { ...state.offer, reference: 'SS-SYNTHETIC-OFFER', status: 'Pending' } }
    }
    if (path.endsWith('/decline')) {
      state.declines++
      state.offer = { ...state.offer, canAccept: false, state: 'Declined' }
      if (options.declinedResponseLost && state.declines === 1) return route.abort('failed')
    }
    return route.fulfill({ json: state.offer })
  })
  return state
}

test('staff can review matching times, send, withdraw and remove at all screen sizes', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await staffFixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/waitlist')
    await expect(page.getByRole('heading', { name: 'A place on the waitlist.' })).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'list')
    await page.getByRole('button', { name: 'Review request for Fictional Client' }).click()
    await expect(page.getByRole('heading', { name: 'Choose an appointment to offer' })).toBeVisible()
    await page.getByRole('group', { name: 'Available offer times' }).getByRole('button').first().click(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'review')
    await page.getByRole('button', { name: 'Send email offer', exact: true }).click(); await expect(page.getByRole('status')).toContainText('queued'); expect(state.sent).toBe(1)
    await page.getByRole('button', { name: 'Review request for Fictional Client' }).click(); await expect(page.getByText('Queued', { exact: false })).toBeVisible()
    if ([390, 1440].includes(width)) await capture(page, 'offered')
    await page.getByRole('button', { name: 'Withdraw offer', exact: true }).click(); await expect(page.getByRole('status')).toContainText('withdrawn')
    await page.getByRole('button', { name: 'Review request for Fictional Client' }).click(); await page.getByRole('button', { name: 'Remove from waitlist' }).click(); await page.getByRole('button', { name: 'Keep request' }).click(); expect(state.rows[0].state).toBe('Waiting')
    await page.getByRole('button', { name: 'Remove from waitlist' }).click()
    if ([390, 1440].includes(width)) await capture(page, 'remove')
    await page.getByRole('button', { name: 'Yes, remove request' }).click(); await expect(page.getByRole('status')).toContainText('removed'); await fits(page)
  }
})

test('staff can add requests, configure expiry and recover from offer conflicts', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); await staffFixture(page, { empty: true, failSettings: true, failOffer: true }); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/waitlist')
    await expect(page.getByRole('heading', { name: 'Room for the next client' })).toBeVisible(); await capture(page, 'empty')
    await page.getByText('Waitlist settings', { exact: true }).click(); await page.getByLabel('Offer expiry (minutes)').fill('30'); await page.getByRole('button', { name: 'Save changes' }).click(); await expect(page.getByRole('alert')).toContainText('Unable to save'); await page.getByRole('button', { name: 'Save changes' }).click(); await expect(page.getByRole('status')).toContainText('settings saved'); await capture(page, 'settings')
    await page.getByText('Waitlist settings', { exact: true }).click(); await page.getByRole('button', { name: 'Add to waitlist', exact: true }).click()
    await page.getByLabel('Client name', { exact: true }).fill('New Fictional Client'); await page.getByLabel('Mobile number', { exact: true }).fill('0821234567'); await page.getByLabel('Email address', { exact: true }).fill('new@example.test'); await page.getByLabel('Requested service').selectOption('service-1'); await page.getByLabel('From date').fill(date); await page.getByLabel('Until date').fill(date); await page.getByRole('checkbox').check(); await fits(page); await capture(page, 'add')
    await page.getByRole('button', { name: 'Add client request', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Client added'); await page.getByRole('button', { name: 'Review request for New Fictional Client' }).click(); await page.getByRole('group', { name: 'Available offer times' }).getByRole('button').click(); await page.getByRole('button', { name: 'Send email offer' }).click(); await expect(page.getByRole('alert')).toContainText('no longer available'); await expect(page.getByRole('button', { name: 'Send email offer' })).toBeDisabled(); await capture(page, 'conflict'); await fits(page)
    await page.getByRole('group', { name: 'Available offer times' }).getByRole('button').click(); await page.getByRole('button', { name: 'Send email offer' }).click(); await expect(page.getByRole('status')).toContainText('queued')
  }
})

test('client reviews and explicitly accepts an offer without persisting its credential', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await offerFixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/waitlist-offer#token=' + token)
    await expect(page.getByRole('heading', { name: 'Does this time work for you?' })).toBeVisible(); expect(new URL(page.url()).hash).toBe(''); await fits(page)
    await expect(page.getByText(/use the link in your original waitlist verification email or contact the salon/)).toBeVisible()
    if ([390, 1440].includes(width)) await capture(page, 'client-offer')
    await page.getByRole('button', { name: 'Accept appointment', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Your appointment is booked.' })).toBeVisible(); expect(state.accepted).toBe(1); await expect(page.getByText('SS-SYNTHETIC-OFFER')).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'accepted')
    expect(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)])).toEqual([[], []]); await page.reload(); await expect(page.getByRole('heading', { name: 'Open your appointment offer email' })).toBeVisible()
  }
})

test('expired, invalid, long-content, live deadline and network error states recover', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); await offerFixture(page, { closed: true, long: true }); await page.setViewportSize({ width, height: 900 }); await page.goto('/waitlist-offer#token=' + token); await expect(page.getByRole('heading', { name: 'This offer has closed.' })).toBeVisible(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your appointment offer.'); await expect(page.getByRole('button', { name: 'Accept appointment' })).toHaveCount(0); await fits(page); await capture(page, 'closed')
  }
  await page.unrouteAll(); await offerFixture(page, { invalid: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/waitlist-offer#token=' + token); await expect(page.getByRole('alert')).toContainText('invalid'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Unable to open your offer.'); await capture(page, 'invalid')
  await page.unrouteAll(); const state = await offerFixture(page, { network: true }); await page.goto('/waitlist-offer#token=' + token); await expect(page.getByRole('alert')).toBeVisible(); await capture(page, 'network'); state.network = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('button', { name: 'Accept appointment' })).toBeVisible()
  await page.unrouteAll(); await offerFixture(page, { conflict: true }); await page.goto('/waitlist-offer#token=' + token); await page.getByRole('button', { name: 'Accept appointment' }).click(); await expect(page.getByRole('alert')).toContainText('no longer available'); await expect(page.getByRole('button', { name: 'Accept appointment' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'This offer has closed.' })).toBeVisible(); await capture(page, 'client-conflict')
  await page.unrouteAll(); await offerFixture(page, { deadline: true }); await page.goto('/waitlist-offer#token=' + token); await expect(page.getByRole('button', { name: 'Accept appointment' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'This offer has closed.' })).toBeVisible({ timeout: 5000 })
})

test('a client can decline and revisit the result on phone and desktop', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll()
    const state = await offerFixture(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/waitlist-offer#token=' + token)
    const decline = page.getByRole('button', { name: 'Decline this time' })
    await expect(decline).toBeVisible()
    await expect(page.getByText(/decline to stay on the waitlist/)).toBeVisible()
    await fits(page)
    if (width <= 390) expect(await decline.evaluate(button => button.getBoundingClientRect().bottom)).toBeLessThanOrEqual(900)
    await capture(page, 'decline-choice')
    expect(state.declines).toBe(0)
    await decline.click()
    const heading = page.getByRole('heading', { name: 'Offer declined.' })
    await expect(heading).toBeFocused()
    await expect(heading).toHaveAccessibleDescription(/keeps your waitlist request in place/)
    await expect(page.getByText('Offered price')).toBeVisible()
    await expect(page.getByText(/Anyone with it can view these details/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accept appointment' })).toHaveCount(0)
    await capture(page, 'declined')
    await page.evaluate(fragment => { window.location.hash = fragment }, 'token=' + token)
    await expect(heading).toBeFocused()
    expect(state.declines).toBe(1)
    expect(state.accepted).toBe(0)
  }
})

test('a decline can recover if the response is lost', async ({ page }) => {
  const state = await offerFixture(page, { declinedResponseLost: true })
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/waitlist-offer#token=' + token)
  const decline = page.getByRole('button', { name: 'Decline this time' })
  await decline.click()
  await expect(page.getByRole('alert')).toContainText('Unable to connect')
  await capture(page, 'decline-error')
  await decline.click()
  await expect(page.getByRole('heading', { name: 'Offer declined.' })).toBeFocused()
  expect(state.declines).toBe(2)
})

test('reception sees a declined offer and can reopen the diary day', async ({ page }) => {
  const state = await staffFixture(page, { role: 'Receptionist' })
  state.rows[0].offer = { ...publicOffer, state: 'Declined', delivery: 'SMTP accepted', automatic: false }
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto('/app/waitlist')
  await expect(page.getByText('Offer declined', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Review request for Fictional Client' }).click()
  await expect(page.getByText('Client declined this time')).toBeVisible()
  await expect(page.getByText('Email delivery · SMTP accepted')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Withdraw offer' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Available offer times' }).getByRole('button')).toContainText('11:00')
  const calendar = page.getByRole('link', { name: 'Open day in calendar' })
  await expect(calendar).toHaveAttribute('href', '/app/calendar?date=' + date)
  await capture(page, 'declined-staff')
  await calendar.click()
  await expect(page.getByRole('button', { name: 'Fill from waitlist' })).toBeVisible()
})

test('empty slots and staff permissions remain clear', async ({ page }) => {
  await staffFixture(page, { emptySlots: true, role: 'Receptionist' }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/waitlist'); await expect(page.getByText('Waitlist settings', { exact: true })).toHaveCount(0); await page.getByRole('button', { name: 'Review request for Fictional Client' }).click(); await expect(page.getByRole('heading', { name: 'No matching times' })).toBeVisible(); await fits(page); await capture(page, 'no-times')
  await page.unrouteAll(); await staffFixture(page, { role: 'Stylist' }); await page.goto('/app/waitlist'); await expect(page.getByRole('heading', { name: 'This page is for salon owners' })).toBeVisible(); await expect(page.getByRole('link', { name: 'Waitlist', exact: true })).toHaveCount(0)
})

test('reopening an accepted offer shows a later cancellation accurately', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); const state = await offerFixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/waitlist-offer#token=' + token)
    await page.getByRole('button', { name: 'Accept appointment', exact: true }).click(); await expect(page.getByText('SS-SYNTHETIC-OFFER')).toBeVisible()
    state.offer.booking = { ...state.offer.booking, status: 'Cancelled' }
    await page.getByRole('button', { name: 'Refresh offer' }).click(); await expect(page.getByRole('heading', { name: 'Your appointment details.' })).toBeVisible(); await expect(page.getByRole('status')).toContainText('Cancelled'); await expect(page.getByRole('button', { name: 'Accept appointment' })).toHaveCount(0); await fits(page); await capture(page, 'cancelled-booking')
  }
})
