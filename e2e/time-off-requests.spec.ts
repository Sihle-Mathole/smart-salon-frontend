import { expect, test, type Page } from '@playwright/test'

const myPath = '/api/salon/me/time-off-requests'
const teamPath = '/api/salon/staff/time-off-requests'
const request = {
  id: 'leave', staffName: 'Leah Mohale', start: '2026-11-28T10:00:00+02:00', end: '2026-11-28T13:00:00+02:00',
  note: 'Family appointment', status: 'Pending', resolvedAt: null as string | null,
}
const appointment = {
  id: 'booking', reference: 'SS-EXAMPLE', customerName: 'Amara Dlamini', serviceName: 'Braids',
  start: '2026-11-28T09:30:00+02:00', end: '2026-11-28T10:30:00+02:00',
}

async function fixture(page: Page, role: 'Owner' | 'Stylist', startsBlocked = false, signedIn = true) {
  await page.clock.setFixedTime(new Date('2026-11-24T10:00:00+02:00'))
  const state = { requests: role === 'Owner' ? [{ ...request }] : [], blocked: startsBlocked, lastSubmission: null as unknown,
    actions: [] as string[], coverAvailable: true, coverAssignment: null as unknown }
  const session = {
    accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: role === 'Owner' ? 'Example Owner' : 'Leah Mohale',
    role, salonName: 'Example Studio', salonSlug: 'example-studio', staffId: role === 'Stylist' ? 'leah' : null,
  }
  await page.route('**/api/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path === '/api/auth/refresh') return signedIn ? route.fulfill({ json: session }) : route.fulfill({ status: 401 })
    if (path === '/api/auth/login') return route.fulfill({ json: session })
    if (path === '/api/salon/appointments' && role === 'Stylist') {
      return route.fulfill({ json: [{
        ...appointment, status: 'Confirmed', staffId: 'leah', staffName: 'Leah Mohale', staffColor: '#245849',
        serviceId: 'braids',
      }] })
    }
    if (path === myPath && req.method() === 'POST') {
      state.lastSubmission = req.postDataJSON()
      state.requests = [{ ...request }]
      return route.fulfill({ json: { id: request.id } })
    }
    if (path === myPath || path === teamPath) return route.fulfill({ json: state.requests })
    if (path === `${teamPath}/leave/review`) return route.fulfill({ json: {
      appointments: state.blocked ? [appointment] : [],
      coverage: [{ date: '2026-11-28', serviceId: 'braids', serviceName: 'Braids', gaps: [{ start: request.start, end: request.end }] }],
      approvalUnavailable: null,
    } })
    if (path === `${teamPath}/leave/appointments/booking/cover`) {
      if (req.method() === 'GET') {
        const times = new URL(req.url()).searchParams
        expect(times.get('start')).toBe(appointment.start)
        expect(times.get('end')).toBe(appointment.end)
        return route.fulfill({ json: state.coverAvailable ? [{ staffId: 'nandi', staffName: 'Nandi Mokoena' }] : [] })
      }
      if (!state.coverAvailable) return route.fulfill({ status: 409, json: { title: 'That stylist is no longer available.' } })
      state.coverAssignment = req.postDataJSON()
      state.blocked = false
      return route.fulfill({ status: 204 })
    }
    const action = path.split('/').at(-1)!
    if (['approve', 'decline', 'withdraw'].includes(action)) {
      state.actions.push(action)
      if (action === 'approve' && state.blocked) return route.fulfill({ status: 409, json: {
        title: 'Move or cancel the affected appointments before approving time off.', appointments: [appointment],
      } })
      state.requests = [{ ...request, status: { approve: 'Approved', decline: 'Declined', withdraw: 'Withdrawn' }[action]!,
        resolvedAt: '2026-11-24T10:00:00+02:00' }]
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_TIME_OFF) return
  await page.evaluate(async () => {
    await document.fonts.ready
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  await page.screenshot({ path: `.impeccable/review/time-off-requests-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled' })
}

for (const [role, path] of [
  ['Owner', '/app/staff?view=time-off&request=leave'],
  ['Stylist', '/app/appointments?date=2026-11-28&appointment=booking'],
] as const) {
  test(`${role} email link opens the linked record after signing in`, async ({ page }) => {
    await fixture(page, role, true, false)
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
    await page.getByLabel('Email address').fill('team@example.test')
    await page.getByLabel('Password', { exact: true }).fill('ExamplePass!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page).toHaveURL(path)
    if (role === 'Owner') await expect(page.getByRole('button', { name: /Find cover for Amara/ })).toBeVisible()
    else await expect(page.getByRole('dialog')).toContainText(appointment.reference)
  })
}

for (const width of [320, 768, 1440]) {
  test(`owner finds cover and clears the conflict at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, 'Owner', true)
    await page.goto('/app/staff?view=time-off')
    await page.getByRole('button', { name: 'Review request' }).click()
    const findCover = page.getByRole('button', { name: /Find cover for Amara/ })
    await expect(findCover).toBeVisible()
    await capture(page, 'cover-closed')
    await findCover.click()
    await expect(page.getByRole('button', { name: /Close cover options/ })).toHaveAttribute('aria-expanded', 'true')
    const assign = page.getByRole('button', { name: 'Assign cover' })
    await expect(assign).toBeDisabled()
    await page.getByLabel('Available stylist').selectOption('nandi')
    await expect(assign).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Approve time off' })).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, 'cover-ready')
    await assign.click()
    const status = page.getByRole('status')
    await expect(status).toHaveText(/Nandi Mokoena will cover Amara Dlamini/)
    await expect(status).toBeFocused()
    await expect(page.getByText('No conflicting appointments.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Approve time off' })).toBeEnabled()
    expect(state.coverAssignment).toEqual({ staffId: 'nandi', start: appointment.start, end: appointment.end })
    await capture(page, 'cover-assigned')
  })

  test(`stylist requests and withdraws time off at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, 'Stylist')
    await page.goto('/app/time-off')
    await page.getByLabel('Starts').fill('2026-11-28T10:00')
    await page.getByLabel('Ends').fill('2026-11-28T13:00')
    await page.getByLabel('Private note (optional)').fill('Family appointment')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, 'stylist-form')
    await page.getByRole('button', { name: 'Send request' }).click()
    const requests = page.getByRole('region', { name: 'My requests' })
    await expect(requests.getByText('Pending')).toBeVisible()
    const notice = page.getByRole('status')
    await expect(notice).toHaveText('Request sent for review.')
    await expect(notice).toBeFocused()
    expect(state.lastSubmission).toEqual({ start: '2026-11-28T08:00:00.000Z', end: '2026-11-28T11:00:00.000Z',
      note: 'Family appointment' })
    await capture(page, 'stylist-pending')
    await requests.getByRole('button', { name: 'Withdraw request' }).click()
    await expect(requests.getByText('Withdrawn')).toBeVisible()
    await expect(notice).toHaveText('Request withdrawn.')
    expect(state.actions).toEqual(['withdraw'])
  })

  test(`owner reviews conflicts and approves the advisory gap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, 'Owner', true)
    await page.goto('/app/staff')
    await page.getByRole('link', { name: 'Time-off requests' }).click()
    await page.getByRole('button', { name: 'Review request' }).click()
    const approval = page.getByRole('button', { name: 'Approve time off' })
    const appointmentLink = page.getByRole('link', { name: /Amara Dlamini/ })
    await expect(appointmentLink).toHaveAttribute('href', '/app/appointments?date=2026-11-28&appointment=booking')
    await expect(appointmentLink).toHaveAttribute('target', '_blank')
    await expect(appointmentLink.locator('strong')).toHaveCSS('text-decoration-line', 'underline')
    await expect(approval).toBeDisabled()
    await expect(page.getByRole('heading', { name: 'New coverage gaps' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    await capture(page, 'owner-conflict')
    state.blocked = false
    await page.getByRole('button', { name: 'Refresh review' }).click()
    await expect(approval).toBeEnabled()
    await capture(page, 'owner-ready')
    await approval.click()
    await expect(page.getByRole('status')).toHaveText('Leah Mohale’s request was approved.')
    await expect(page.getByRole('status')).toBeFocused()
    await page.getByText('Resolved requests (1)').click()
    await expect(page.getByText('Approved', { exact: true })).toBeVisible()
    expect(state.actions).toEqual(['approve'])
    await capture(page, 'owner-approved')
  })
}

test('lost availability exposes a recheck and keeps the diary fallback', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const state = await fixture(page, 'Owner', true)
  await page.goto('/app/staff?view=time-off')
  await page.getByRole('button', { name: 'Review request' }).click()
  await page.getByRole('button', { name: /Find cover for Amara/ }).click()
  await page.getByLabel('Available stylist').selectOption('nandi')
  state.coverAvailable = false
  await page.getByRole('button', { name: 'Assign cover' }).click()
  await expect(page.getByRole('alert')).toContainText('no longer available')
  await expect(page.getByRole('button', { name: 'Assign cover' })).toBeDisabled()
  await capture(page, 'cover-stale')
  await page.getByRole('button', { name: 'Check cover again' }).click()
  await expect(page.getByText(/No stylist can cover this time/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Cover options for Amara Dlamini' })).toBeFocused()
  await expect(page.getByRole('link', { name: /Amara Dlamini/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve time off' })).toBeDisabled()
  await capture(page, 'cover-empty')
})

test('owner sees a booking added after opening the review and can decline', async ({ page }) => {
  const state = await fixture(page, 'Owner')
  await page.goto('/app/staff?view=time-off')
  await page.getByRole('button', { name: 'Review request' }).click()
  const approval = page.getByRole('button', { name: 'Approve time off' })
  await expect(approval).toBeEnabled()
  state.blocked = true
  await approval.click()
  await expect(page.getByRole('alert')).toContainText('affected appointments')
  await expect(page.getByRole('link', { name: /Amara Dlamini/ })).toBeVisible()
  await expect(approval).toBeDisabled()
  await page.getByRole('button', { name: 'Decline', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Leah Mohale’s request was declined.')
  expect(state.actions).toEqual(['approve', 'decline'])
})
