import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'

const salon = 'synthetic-studio'
const publicPath = `/api/public/salons/${salon}`
const signupPath = '/api/public/waitlist-signups'
const token = 'A'.repeat(64)
const serviceName = 'Colour touch-up'
const preferredDate = shiftDate(today(), 7)
const followingDate = shiftDate(preferredDate, 3)

async function fixture(page: Page, enabled = true) {
  const state = {
    signup: '', action: '', submissions: 0, failSignup: false, failView: false, failSave: false,
    preferences: { from: preferredDate, to: followingDate, earliest: '09:00:00', latest: '18:00:00', preferredStaffId: 'mia' },
    offer: { id: 'offer-1', staffName: 'Mia Dlamini', start: `${preferredDate}T10:00:00+02:00`, end: `${preferredDate}T11:00:00+02:00` },
  }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === publicPath) return route.fulfill({ json: {
      name: 'Synthetic Studio', slug: salon, description: 'Hair care by appointment in Rosebank.',
      address: '42 Example Lane, Johannesburg', phone: '+27820000001', hours: [], waitlistEnabled: enabled,
      services: [{ id: 'colour', name: serviceName, price: 650, durationMinutes: 60, category: 'Hair', description: 'Refresh your colour.' }],
      staff: [{ id: 'mia', name: 'Mia Dlamini', title: 'Stylist', color: '#245849', serviceIds: ['colour'] }],
    } })
    if (pathname === publicPath + '/availability') return route.fulfill({ json: [] })
    if (pathname === publicPath + '/next-available-dates') return route.fulfill({
      json: { through: shiftDate(searchParams.get('after')!, 7), dates: [] },
    })
    if (pathname === publicPath + '/waitlist') {
      expect(request.method()).toBe('POST')
      expect(request.postDataJSON()).toMatchObject({
        serviceId: 'colour', preferredStaffId: 'mia', from: preferredDate, to: followingDate,
        earliest: '09:00:00', latest: '18:00:00', name: 'Synthetic Client', mobile: '0820000001',
        email: 'client@example.test', consent: true,
      })
      state.submissions++
      if (state.failSignup) return route.fulfill({ status: 503, json: { title: 'Unable to queue verification. Try again.' } })
      state.signup = 'PendingVerification'
      return route.fulfill({ status: 202, json: { verificationRequired: true } })
    }
    if (pathname.startsWith(signupPath + '/')) {
      expect(request.method()).toBe('POST')
      expect(request.url()).not.toContain(token)
      expect(request.headers().authorization).toBeUndefined()
      const action = pathname.split('/').at(-1)
      const payload = request.postDataJSON()
      if (action === 'preferences') {
        expect(payload.token).toBe(token)
        if (state.failSave) return route.fulfill({ status: 503, json: { title: 'Unable to save preferences. Try again.' } })
        const { from, to, earliest, latest, preferredStaffId, confirmCloseOfferId } = payload
        if (earliest > '10:00:00' && confirmCloseOfferId !== state.offer.id)
          return route.fulfill({ json: { signup: null, offerToClose: state.offer } })
        state.preferences = { from, to, earliest, latest, preferredStaffId }
      } else {
        expect(payload).toEqual({ token })
      }
      if (action === 'confirm') state.signup = 'Joined'
      if (action === 'leave') state.signup = 'Removed'
      state.action = action ?? ''
      if (state.failView) return route.fulfill({ status: 503, json: { title: 'Unable to open your request. Try again.' } })
      if (!state.signup) return route.fulfill({ status: 404, json: { title: 'This waitlist link is invalid or has expired.' } })
      const signup = {
        salonName: 'Synthetic Studio', salonSlug: salon, serviceName,
        staffName: state.preferences.preferredStaffId === 'mia' ? 'Mia Dlamini' : 'Ava Nkosi',
        ...state.preferences,
        state: state.signup,
        editor: state.signup === 'Joined' ? {
          firstAllowedDate: today(), lastAllowedDate: shiftDate(today(), 90),
          preferredStaffId: state.preferences.preferredStaffId,
          stylists: [{ id: 'mia', name: 'Mia Dlamini' }, { id: 'ava', name: 'Ava Nkosi' }],
        } : null,
      }
      return route.fulfill({ json: action === 'preferences' ? { signup, offerToClose: null } : signup })
    }
    return route.fulfill({ status: 401, json: {} })
  })
  return state
}

async function openTimes(page: Page) {
  await page.goto(`/s/${salon}`)
  await page.getByRole('button', { name: `Book ${serviceName}` }).click()
  await page.getByLabel('Your preferred specialist').selectOption('mia')
  await page.getByLabel('Appointment date').fill(preferredDate)
  await expect(page.getByRole('heading', { name: 'No times with this specialist' })).toBeVisible()
}

async function fillForm(page: Page) {
  await page.getByRole('button', { name: 'Join the waitlist' }).click()
  await expect(page.getByRole('heading', { name: 'Join the waitlist' })).toBeFocused()
  await expect(page.getByLabel('First acceptable date')).toHaveValue(preferredDate)
  await expect(page.getByLabel('Last acceptable date')).toHaveValue(preferredDate)
  await page.getByLabel('Last acceptable date').fill(followingDate)
  await page.getByLabel('Full name').fill('Synthetic Client')
  await page.getByLabel('Mobile number').fill('0820000001')
  await page.getByLabel('Email address').fill('client@example.test')
  await page.getByRole('checkbox', { name: /email me about this waitlist request/ }).check()
}

async function capture(page: Page, state: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  const captureRequested = state.endsWith('-preferences')
    ? process.env.CAPTURE_WAITLIST_PREFERENCES : process.env.CAPTURE_PUBLIC_WAITLIST
  if (!captureRequested) return
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/public-waitlist-${state}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`clients can edit and confirm an offer closure at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    state.signup = 'Joined'
    await page.goto('/waitlist-signup#token=' + token)
    const edit = page.getByRole('button', { name: 'Edit preferences' })
    await edit.click()
    await expect(page.getByRole('heading', { name: 'Edit waitlist preferences' })).toBeFocused()
    await expect(page.getByLabel('Preferred stylist')).toHaveValue('mia')
    await expect(page.getByLabel('First acceptable date')).toHaveValue(preferredDate)
    await capture(page, 'edit-preferences')
    await page.getByLabel('Preferred stylist').selectOption('ava')
    await page.getByLabel('Earliest start (SAST)').fill('15:00')
    await page.getByRole('button', { name: 'Save preferences' }).click()
    const confirmation = page.getByRole('heading', { name: 'Saving will close this offer' })
    await expect(confirmation).toBeFocused()
    await expect(page.getByText('10:00–11:00 SAST · Mia Dlamini')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save and close offer' })).toBeInViewport()
    expect(state.preferences.earliest).toBe('09:00:00')
    await capture(page, 'confirm-preferences')
    await page.getByRole('button', { name: 'Back to editing' }).click()
    await expect(page.getByLabel('Earliest start (SAST)')).toHaveValue('15:00')
    await page.getByRole('button', { name: 'Save preferences' }).click()
    await expect(confirmation).toBeFocused()
    await page.getByRole('button', { name: 'Save and close offer' }).click()
    await expect(page.getByRole('status')).toContainText('Preferences saved. You kept your place')
    await expect(page.getByText('Synthetic Studio · Ava Nkosi')).toBeVisible()
    await expect(edit).toBeFocused()
    expect(state.preferences.earliest).toBe('15:00:00')
    if (width === 390) await capture(page, 'saved-preferences')
  })

  test(`a client can request, confirm and leave at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page)
    await openTimes(page)
    if (width === 390 || width === 1440) await capture(page, 'no-times')
    await fillForm(page)
    await capture(page, 'form')
    await page.getByRole('button', { name: 'Send verification email' }).click()
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused()
    expect(state.submissions).toBe(1)
    if (width === 390) await capture(page, 'check-email')

    await page.goto('/waitlist-signup#token=' + token)
    await expect(page.getByRole('heading', { name: 'Confirm your waitlist request' })).toBeFocused()
    expect(new URL(page.url()).hash).toBe('')
    expect(state.action).toBe('view')
    if (width === 390 || width === 1440) await capture(page, 'confirm')
    await page.getByRole('button', { name: 'Confirm and join' }).click()
    await expect(page.getByRole('heading', { name: 'You’re on the waitlist' })).toBeFocused()
    if (width === 390) await capture(page, 'joined')
    await page.getByRole('button', { name: 'Leave waitlist' }).click()
    await expect(page.getByRole('heading', { name: 'You’ve left the waitlist' })).toBeFocused()
    if (width === 390) await capture(page, 'left')
  })
}

test('a failed save keeps the edit and a replacement offer requires a fresh confirmation', async ({ page }) => {
  const state = await fixture(page)
  state.signup = 'Joined'
  await page.goto('/waitlist-signup#token=' + token)
  await page.getByRole('button', { name: 'Edit preferences' }).click()
  await page.getByLabel('Earliest start (SAST)').fill('16:00')
  state.failSave = true
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByRole('alert')).toContainText('Unable to save preferences')
  await expect(page.getByLabel('Earliest start (SAST)')).toHaveValue('16:00')
  state.failSave = false
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByText('10:00–11:00 SAST · Mia Dlamini')).toBeVisible()
  state.offer = { ...state.offer, id: 'offer-2', start: `${preferredDate}T12:00:00+02:00`, end: `${preferredDate}T13:00:00+02:00` }
  await page.getByRole('button', { name: 'Save and close offer' }).click()
  await expect(page.getByText('12:00–13:00 SAST · Mia Dlamini')).toBeVisible()
  expect(state.preferences.earliest).toBe('09:00:00')
  await page.getByRole('button', { name: 'Save and close offer' }).click()
  await expect(page.getByRole('status')).toContainText('Preferences saved')
  expect(state.preferences.earliest).toBe('16:00:00')
})

test('salons with a paused waitlist have no signup action', async ({ page }) => {
  await fixture(page, false)
  await openTimes(page)
  await expect(page.getByRole('button', { name: 'Join the waitlist' })).toHaveCount(0)
})

test('the form keeps details if verification cannot be queued', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page)
  state.failSignup = true
  await openTimes(page)
  const trigger = page.getByRole('button', { name: 'Join the waitlist' })
  await trigger.click()
  await page.getByRole('button', { name: 'Back to available times' }).click()
  await expect(trigger).toBeFocused()
  await fillForm(page)
  await page.getByRole('button', { name: 'Send verification email' }).click()
  await expect(page.getByRole('alert')).toContainText('Unable to queue verification')
  await expect(page.getByLabel('Email address')).toHaveValue('client@example.test')
  await capture(page, 'error')
  state.failSignup = false
  await page.getByRole('button', { name: 'Send verification email' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
})

test('a private link can recover from a failed read and shows an expired request safely', async ({ page }) => {
  const state = await fixture(page)
  state.signup = 'PendingVerification'
  state.failView = true
  await page.goto('/waitlist-signup#token=' + token)
  await expect(page.getByRole('alert')).toContainText('Unable to open your request')
  await expect(page.getByRole('button', { name: 'Confirm and join' })).toHaveCount(0)
  state.failView = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'Confirm and join' })).toBeVisible()
  state.signup = ''
  await page.goto('/waitlist-signup#token=' + token)
  await expect(page.getByRole('alert')).toContainText('This waitlist link is invalid or has expired')
  await expect(page.getByRole('button', { name: 'Confirm and join' })).toHaveCount(0)
})
