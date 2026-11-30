import { expect, test, type Page } from '@playwright/test'
import type { Appointment, Role, Slot } from '../src/lib/types'

const day = '2026-11-23'
const now = `${day}T10:25:00+02:00`
const root = '/api/salon/appointments/walk-ins'
const opening: Slot = { staffId: 'leah', staffName: 'Leah Mohale', start: `${day}T10:45:00+02:00` }
const reference = 'SS-QUEUE-EXAMPLE'

interface Entry {
  id: string
  clientName: string
  serviceName: string
  preferredStaffName: string | null
  arrivedAt: string
  opening: Slot | null
}

async function fixture(page: Page, role: Role = 'Receptionist', stale?: 'opening' | 'stylist') {
  await page.clock.install({ time: new Date(now) })
  const state = {
    joined: [] as unknown[],
    appointments: [] as Appointment[],
    queue: [{
      id: 'earlier', clientName: 'Amara Dlamini', serviceName: 'Wash and style',
      preferredStaffName: 'Morgan Dube', arrivedAt: `${day}T10:00:00+02:00`, opening: null,
    }] as Entry[],
  }
  let stylistAvailable = true
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: role === 'Stylist' ? 'leah' : null,
    } })
    if (pathname === '/api/salon/services') return route.fulfill({ json: [
      { id: 'wash', name: 'Wash and style', durationMinutes: 60, price: 300, active: true },
    ] })
    if (pathname === '/api/salon/customers') return route.fulfill({ json: [
      { id: 'client', name: 'Zola Nkosi', mobile: '+27821010741' },
    ] })
    if (pathname === '/api/salon/staff') return route.fulfill({ json: [
      { id: 'leah', name: 'Leah Mohale', active: stylistAvailable, serviceIds: ['wash'] },
      { id: 'morgan', name: 'Morgan Dube', active: true, serviceIds: ['wash'] },
      { id: 'unqualified', name: 'Faye Thomas', active: true, serviceIds: [] },
    ] })
    if (pathname === `${root}/queue`) {
      if (request.method() === 'POST') {
        const input = request.postDataJSON()
        state.joined.push(input)
        if (stale === 'stylist' && stylistAvailable) {
          stylistAvailable = false
          return route.fulfill({ status: 409, json: { title: 'Choose an active team member who offers this service.' } })
        }
        state.queue.push({
          id: 'later', clientName: input.newClient?.name ?? 'Zola Nkosi', serviceName: 'Wash and style',
          preferredStaffName: input.preferredStaffId ? 'Leah Mohale' : null, arrivedAt: now, opening: null,
        })
        return route.fulfill({ json: 'later' })
      }
      return route.fulfill({ json: state.queue })
    }
    if (pathname === `${root}/queue/earlier/leave`) {
      state.queue.shift()
      return route.fulfill({ status: 204 })
    }
    if (pathname === `${root}/queue/later/book`) {
      const entry = state.queue[1]
      if (stale === 'opening') {
        entry.opening = null
        return route.fulfill({ status: 409, json: { title: 'That opening has changed. Review the latest time before booking.' } })
      }
      expect(request.postDataJSON()).toEqual({ staffId: opening.staffId, start: opening.start })
      state.queue.pop()
      state.appointments.push({
        id: 'visit', reference, customerName: entry.clientName, mobile: null, status: 'Confirmed',
        serviceName: entry.serviceName, serviceId: 'wash', staffId: opening.staffId,
        staffName: opening.staffName, staffColor: '#245849', start: opening.start,
        end: `${day}T11:45:00+02:00`, price: 300, checkedInAt: entry.arrivedAt, serviceStartedAt: null,
      })
      return route.fulfill({ json: { appointmentId: 'visit', reference } })
    }
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: state.appointments })
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_WALK_IN_QUEUE) return
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({
    path: `.impeccable/review/walk-in-queue-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled',
  })
}

async function fillQueueEntry(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Join walk-in queue' })
  await dialog.getByLabel('Service', { exact: true }).selectOption('wash')
  await dialog.getByLabel('Client', { exact: true }).selectOption('client')
  await expect(dialog.getByRole('option', { name: 'Faye Thomas' })).toHaveCount(0)
  await dialog.getByLabel('Preferred stylist').selectOption('leah')
  return dialog
}

for (const width of [320, 768, 1440]) {
  test(`reception queues and books the first compatible walk-in at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 1440 ? 'Owner' : 'Receptionist')
    await page.goto('/app/appointments')
    await page.getByRole('button', { name: 'Add walk-in' }).click({ timeout: 15_000 })
    const book = page.getByRole('dialog', { name: 'Add walk-in' })
    await book.getByLabel('Service', { exact: true }).selectOption('wash')
    await expect(book.getByText('No more times for this service today.', { exact: false })).toBeVisible()
    await book.getByRole('button', { name: 'Wait for an opening' }).click()
    const dialog = await fillQueueEntry(page)
    expect(await dialog.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual((await dialog.boundingBox())!.width + 1)
    await capture(page, 'join')
    await dialog.getByRole('button', { name: 'Join queue' }).click()
    const queue = page.getByRole('region', { name: 'Walk-ins waiting for a slot' })
    await expect(queue.getByRole('heading')).toBeFocused({ timeout: 15_000 })
    await expect(queue.getByRole('listitem')).toHaveCount(2)
    await expect(queue.getByRole('listitem').first()).toContainText('Arrived 10:00 · Waiting 25 min')
    await expect(queue.getByRole('listitem').last()).toContainText('Zola Nkosi')
    await expect(queue.getByRole('button', { name: /Book opening/ })).toHaveCount(0)
    expect(state.joined).toMatchObject([{ serviceId: 'wash', customerId: 'client', preferredStaffId: 'leah' }])

    state.queue[1].opening = opening
    await page.clock.fastForward(15_000)
    await expect(queue.getByText('First match · 10:45 with Leah Mohale')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'match')
    await queue.getByRole('button', { name: 'Book opening for Zola Nkosi' }).click()
    const confirmation = page.getByRole('dialog', { name: 'Book this opening' })
    await expect(confirmation).toContainText('10:45 SAST with Leah Mohale')
    await capture(page, 'confirm')
    await confirmation.getByRole('button', { name: 'Book and check in' }).click()
    const checkedIn = page.getByRole('region', { name: 'Clients waiting now' })
    await expect(checkedIn.getByRole('heading')).toBeFocused()
    await expect(checkedIn.getByRole('listitem')).toContainText('Arrived 10:25 · Scheduled 10:45')
    await expect(queue.getByRole('listitem')).toHaveCount(1)
  })
}

test('a lost opening can be refreshed and a departure removes only that client', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Receptionist', 'opening')
  await page.goto('/app/appointments?view=waiting-now')
  const queue = page.getByRole('region', { name: 'Walk-ins waiting for a slot' })
  await queue.getByRole('button', { name: 'Join queue' }).click({ timeout: 15_000 })
  const join = await fillQueueEntry(page)
  await join.getByRole('button', { name: 'Join queue' }).click()
  await expect(queue.getByRole('listitem')).toHaveCount(2)
  state.queue[1].opening = opening
  await page.clock.fastForward(15_000)
  await queue.getByRole('button', { name: 'Book opening for Zola Nkosi' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Book and check in' }).click()
  await expect(dialog.getByRole('alert')).toContainText('That opening has changed')
  await capture(page, 'conflict')
  await dialog.getByRole('button', { name: 'Back to queue' }).click()
  await expect(queue.getByRole('button', { name: /Book opening/ })).toHaveCount(0)
  await queue.getByRole('button', { name: 'Mark Amara Dlamini as left without service' }).click()
  await expect(dialog).toContainText('Amara Dlamini')
  await capture(page, 'leave')
  await dialog.getByRole('button', { name: 'Confirm departure' }).click()
  await expect(queue.getByRole('status')).toHaveText('Amara Dlamini left without service.')
  await expect(queue.getByRole('listitem')).toHaveCount(1)
  await expect(queue.getByRole('listitem')).toContainText('Zola Nkosi')
})

test('a new client stays in the form when their preferred stylist becomes unavailable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Receptionist', 'stylist')
  await page.goto('/app/appointments?view=waiting-now')
  const queue = page.getByRole('region', { name: 'Walk-ins waiting for a slot' })
  await queue.getByRole('button', { name: 'Join queue' }).click({ timeout: 15_000 })
  const dialog = await fillQueueEntry(page)
  await dialog.getByLabel('Client', { exact: true }).selectOption('new-client')
  await dialog.getByLabel('Full name').fill('Kea Mokoena')
  await dialog.getByLabel('Mobile number').fill('082 101 0755')
  const submit = dialog.getByRole('button', { name: 'Join queue' })
  await expect(submit).toBeDisabled()
  await dialog.getByRole('checkbox', { name: /contact details for this walk-in/ }).check()
  await submit.click()
  const preference = dialog.getByLabel('Preferred stylist')
  await expect(preference).toHaveAccessibleDescription('Choose another stylist or Any qualified stylist.')
  await expect(preference.locator('option:checked')).toHaveText('Preferred stylist unavailable')
  await expect(submit).toBeDisabled()
  await expect(dialog.getByLabel('Full name')).toHaveValue('Kea Mokoena')
  await capture(page, 'staff-conflict')
  await preference.selectOption('')
  await submit.click()
  await expect(queue.getByRole('listitem').last()).toContainText('Kea Mokoena')
  expect(state.joined[1]).toMatchObject({
    preferredStaffId: null, newClient: { name: 'Kea Mokoena', mobile: '082 101 0755', consent: true },
  })
})

test('stylists see scheduled check-ins without the unbooked queue', async ({ page }) => {
  await fixture(page, 'Stylist')
  await page.goto('/app/appointments?view=waiting-now')
  await expect(page.getByRole('heading', { name: 'Clients waiting now' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Walk-ins waiting for a slot' })).toHaveCount(0)
})
