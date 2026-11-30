import { expect, test, type Page } from '@playwright/test'
import type { Appointment, Role } from '../src/lib/types'

const date = '2026-11-23'
const arrival = `${date}T10:05:00+02:00`
const start = `${date}T10:15:00+02:00`
const later = `${date}T10:30:00+02:00`
const reference = 'SS-WALK-IN-TEST'
const stylist = 'Leah Mohale'
const client = 'Synthetic Walk-in Client'
const root = '/api/salon/appointments/walk-ins'

interface Request {
  requestId: string
  staffId: string
  serviceId: string
  start: string
  customerId: string | null
  newClient: { name: string; mobile: string; consent: boolean } | null
}

async function fixture(page: Page, role: Role, failure?: 'conflict' | 'lost-response') {
  await page.clock.setFixedTime(new Date(arrival))
  const state = { requests: [] as Request[], slots: [
    { staffId: 'leah', staffName: stylist, start },
    { staffId: 'morgan', staffName: 'Morgan Dube', start: later },
  ], appointments: [] as Appointment[] }
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: role === 'Stylist' ? 'leah' : null,
    } })
    if (pathname === '/api/salon/services') return route.fulfill({ json: [
      { id: 'wash', name: 'Wash and style', durationMinutes: 60, price: 300, active: true },
      { id: 'braids', name: 'Braids', durationMinutes: 120, price: 600, active: true },
    ] })
    if (pathname === '/api/salon/customers') return route.fulfill({ json: [
      { id: 'existing', name: client, mobile: '+27821010741' },
      { id: 'same-name', name: client, mobile: '+27821010742' },
    ] })
    if (pathname === `${root}/availability`) {
      return route.fulfill({ json: request.url().endsWith('serviceId=braids') ? [] : state.slots })
    }
    if (pathname === root) {
      const input: Request = request.postDataJSON()
      state.requests.push(input)
      if (failure === 'conflict' && state.requests.length === 1) {
        state.slots.shift()
        return route.fulfill({ status: 409, json: { title: 'That time is no longer available. Please choose another slot.' } })
      }
      if (failure === 'lost-response' && state.requests.length > 1)
        return route.fulfill({ json: { appointmentId: 'visit', reference } })
      state.appointments.push({
        id: 'visit', reference, customerName: input.newClient?.name ?? client, mobile: null,
        status: 'Confirmed', serviceName: 'Wash and style', serviceId: input.serviceId, staffId: input.staffId,
        staffName: state.slots.find(slot => slot.staffId === input.staffId)!.staffName, staffColor: '#245849',
        start: input.start, end: `${date}T11:30:00+02:00`, price: 300, checkedInAt: arrival, serviceStartedAt: null,
      })
      if (failure === 'lost-response')
        return route.fulfill({ status: 503, json: { title: 'The confirmation response was lost.' } })
      return route.fulfill({ json: { appointmentId: 'visit', reference } })
    }
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: state.appointments })
    return route.fulfill({ json: [] })
  })
  return state
}

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_WALK_IN_SERVICE) return
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({
    path: `.impeccable/review/walk-in-service-${state}-${page.viewportSize()!.width}.png`,
    fullPage: true, animations: 'disabled',
  })
}

for (const width of [320, 768, 1440]) {
  test(`front desk books and checks in a walk-in at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 1440 ? 'Owner' : 'Receptionist')
    await page.goto('/app/appointments')
    await page.getByRole('button', { name: 'Add walk-in' }).click({ timeout: 15_000 })
    const dialog = page.getByRole('dialog', { name: 'Add walk-in' })
    await dialog.getByLabel('Service', { exact: true }).selectOption('wash')
    await dialog.getByLabel('Client', { exact: true }).selectOption('existing')
    if (width === 320) await expect(dialog.getByLabel('Client', { exact: true }))
      .toHaveAccessibleDescription(`${client} · +27821010741`)
    const submit = dialog.getByRole('button', { name: 'Book and check in' })
    await expect(submit).toBeDisabled()
    await dialog.getByRole('radio', { name: 'Leah Mohale 10:15' }).check()
    await expect(submit).toBeEnabled()
    expect(await dialog.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual((await dialog.boundingBox())!.width + 1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await capture(page, 'confirm')

    await submit.click()
    await expect(dialog).toHaveCount(0)
    await expect(page).toHaveURL(/view=waiting-now/)
    await expect(page.getByRole('heading', { name: 'Clients waiting now' })).toBeFocused({ timeout: 15_000 })
    await expect(page.getByText(`Booking ${reference}`)).toBeVisible()
    const queue = page.getByRole('region', { name: 'Clients waiting now' })
    await expect(queue.getByRole('listitem')).toContainText(client)
    await expect(queue.getByRole('listitem')).toContainText('Arrived 10:05 · Scheduled 10:15')
    expect(state.requests).toHaveLength(1)
    expect(state.requests[0]).toMatchObject({ serviceId: 'wash', staffId: 'leah', start, customerId: 'existing', newClient: null })
    await capture(page, 'queue')
  })
}

test('new client details survive a lost slot and the choices refresh', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Receptionist', 'conflict')
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: 'Add walk-in' }).click({ timeout: 15_000 })
  const dialog = page.getByRole('dialog', { name: 'Add walk-in' })
  const service = dialog.getByLabel('Service', { exact: true })
  await service.selectOption('braids')
  await expect(dialog.getByRole('status')).toContainText('No more times for this service today.')
  await capture(page, 'empty')
  await service.selectOption('wash')
  await dialog.getByLabel('Client', { exact: true }).selectOption('new-client')
  await dialog.getByLabel('Full name').fill('First Visit Client')
  await dialog.getByLabel('Mobile number').fill('082 101 0743')
  await dialog.getByRole('radio', { name: 'Leah Mohale 10:15' }).check()
  const submit = dialog.getByRole('button', { name: 'Book and check in' })
  await expect(submit).toBeDisabled()
  await dialog.getByRole('checkbox', { name: /client agrees/ }).check()
  await submit.click()
  await expect(dialog.getByRole('alert')).toContainText('That time is no longer available')
  await expect(dialog.getByRole('radio', { name: /Leah/ })).toHaveCount(0)
  await expect(dialog.getByLabel('Full name')).toHaveValue('First Visit Client')
  await expect(submit).toBeDisabled()
  await capture(page, 'conflict')
  await dialog.getByRole('radio', { name: 'Morgan Dube 10:30' }).check()
  await submit.click()
  await expect(page.getByRole('region', { name: 'Clients waiting now' })).toContainText('First Visit Client', { timeout: 15_000 })
  expect(state.requests[1].requestId).toBe(state.requests[0].requestId)
  expect(state.requests[1]).toMatchObject({
    staffId: 'morgan', start: later, customerId: null,
    newClient: { name: 'First Visit Client', mobile: '082 101 0743', consent: true },
  })
})

test('a lost response preserves the exact booking for recovery', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, 'Receptionist', 'lost-response')
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: 'Add walk-in' }).click({ timeout: 15_000 })
  const dialog = page.getByRole('dialog', { name: 'Add walk-in' })
  await dialog.getByLabel('Service', { exact: true }).selectOption('wash')
  await dialog.getByLabel('Client', { exact: true }).selectOption('same-name')
  await dialog.getByRole('radio', { name: 'Leah Mohale 10:15' }).check()
  await dialog.getByRole('button', { name: 'Book and check in' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Retry to recover this booking')
  await expect(dialog.getByLabel('Client', { exact: true })).toBeDisabled()
  await capture(page, 'retry')
  await dialog.getByRole('button', { name: 'Retry check-in' }).click()
  await expect(page.getByRole('region', { name: 'Clients waiting now' }).getByRole('listitem')).toHaveCount(1, { timeout: 15_000 })
  expect(state.requests[1]).toEqual(state.requests[0])
})

test('stylist sees the diary without the front desk action', async ({ page }) => {
  await fixture(page, 'Stylist')
  await page.goto('/app/appointments')
  await expect(page.getByRole('heading', { name: 'Your appointments.' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Add walk-in' })).toHaveCount(0)
})
