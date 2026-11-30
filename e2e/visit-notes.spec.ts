import { expect, test, type Page } from '@playwright/test'
import { shiftDate, today } from '../src/lib/format'
import type { Appointment, Role } from '../src/lib/types'

const day = today()
const client = { id: 'client', name: 'Synthetic Client', mobile: '0820000011', email: null, notes: '',
  completedVisits: 1, lastVisit: shiftDate(day, -31), consentAt: day }
const visit: Appointment = {
  id: 'visit', reference: 'SS-VISIT', customerName: client.name, mobile: client.mobile,
  serviceName: 'Colour touch-up', serviceId: 'colour', staffId: 'mia', staffName: 'Mia Dlamini',
  staffColor: '#245849', start: day + 'T16:00:00+02:00', end: day + 'T17:00:00+02:00', price: 650, status: 'Confirmed',
}
const past = { ...visit, id: 'past', serviceName: 'Colour and finish', status: 'Completed', start: client.lastVisit + 'T10:00:00+02:00' }
const earlierNote = 'Shade 6N at the roots.\nClient liked a soft finish.'
const draft = 'Refreshed the root colour.\nRepeat the soft finish next time.'
type SavedNote = { note: string | null; version: number }

async function fixture(page: Page, role: Role = 'Owner') {
  const state = {
    notes: new Map<string, SavedNote>([[visit.id, { note: null, version: 0 }], [past.id, { note: earlierNote, version: 1 }]]),
    reads: [] as string[], writes: [] as SavedNote[],
  }
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname, search } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Staff', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: role === 'Stylist' ? visit.staffId : null,
    } })
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: [role === 'Stylist' ? { ...visit, mobile: null, price: null } : visit] })
    if (pathname === '/api/salon/customers') return route.fulfill({ json: [client] })
    if (pathname === '/api/salon/customers/' + client.id + '/history') return route.fulfill({ json: [visit, past] })
    const id = pathname.match(/^\/api\/salon\/appointments\/([^/]+)\/visit-note$/)?.[1]
    if (id && state.notes.has(id)) {
      const current = state.notes.get(id)!
      if (request.method() === 'PUT') {
        const value = request.postDataJSON() as SavedNote
        state.writes.push(value)
        if (current.version !== value.version) return route.fulfill({
          status: 409, json: { title: 'Someone changed this visit note while you were editing.' },
        })
        const updated = { note: value.note?.trim() || null, version: current.version + 1 }
        state.notes.set(id, updated)
        return route.fulfill({ json: updated })
      }
      state.reads.push(pathname + search)
      return route.fulfill({ json: { current, previous: id === visit.id && search ? [{
        appointmentId: past.id, serviceName: past.serviceName, start: past.start, note: state.notes.get(past.id)!.note,
      }] : [] } })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

async function diary(page: Page) {
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: `Manage ${client.name}'s appointment` }).click()
  return page.getByRole('dialog', { name: 'Appointment details' })
}

async function history(page: Page) {
  await page.goto('/app/customers')
  await page.getByRole('button', { name: `View ${client.name}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: client.name })
  await dialog.getByRole('button', { name: 'Booking history' }).click()
  await expect(dialog.getByText(past.serviceName, { exact: true })).toBeVisible()
  return dialog
}

async function capture(page: Page, state: string) {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  if (!process.env.CAPTURE_VISIT_NOTES) return
  await page.screenshot({ path: `.impeccable/review/visit-notes-${state}-${width}.png`,
    fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`staff can record one visit and read earlier notes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const state = await fixture(page, width === 320 ? 'Stylist' : 'Owner')
    const dialog = await diary(page)
    const clientName = dialog.getByRole('heading', { name: client.name })
    await expect(clientName).toBeVisible()
    expect((await clientName.boundingBox())!.height).toBeLessThan(65)
    expect(state.reads).toHaveLength(0)
    const toggle = dialog.getByRole('button', { name: 'Visit notes', exact: true })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.press('Enter')
    await expect(dialog.getByRole('button', { name: 'Hide visit notes' })).toHaveAttribute('aria-expanded', 'true')
    const field = dialog.getByLabel('Private visit note')
    await expect(field).toBeEmpty()
    await expect(field).toHaveAttribute('maxlength', '2000')
    expect(state.reads[0]).toContain('?includePrevious=true')
    await field.fill(draft)
    await dialog.getByRole('button', { name: 'Hide visit notes' }).click()
    await expect(field).toBeHidden()
    await toggle.click()
    await expect(field).toHaveValue(draft)
    await capture(page, 'editor')
    await dialog.getByRole('button', { name: 'Save visit note' }).click()
    await expect(dialog.getByText('Visit note saved.')).toBeVisible()
    expect(state.notes.get(visit.id)).toEqual({ note: draft, version: 1 })
    await dialog.getByText('Previous visit notes', { exact: true }).click()
    await expect(dialog.getByText('Shade 6N at the roots.', { exact: false })).toBeVisible()
    if (width === 320) {
      await dialog.getByText('Shade 6N at the roots.', { exact: false }).scrollIntoViewIfNeeded()
      await capture(page, 'previous')
    } else {
      const clientHistory = await history(page)
      const row = clientHistory.getByRole('listitem').filter({ hasText: visit.serviceName })
      await row.getByRole('button', { name: 'Visit notes', exact: true }).click()
      await expect(row.getByLabel('Private visit note')).toHaveValue(draft)
      await capture(page, 'history')
      expect(state.reads.at(-1)).not.toContain('?includePrevious')
    }
  })
}

test('concurrent edits let staff review the latest note while preserving their draft', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  const state = await fixture(page)
  const dialog = await diary(page)
  await dialog.getByRole('button', { name: 'Visit notes', exact: true }).click()
  const field = dialog.getByLabel('Private visit note')
  const save = dialog.getByRole('button', { name: 'Save visit note' })
  await field.fill(draft)
  const latestNote = Array.from({ length: 34 }, (_, index) =>
    `${index + 1}. Updated by another staff member. Review at next visit.`).join('\n')
  expect(latestNote.length).toBeLessThanOrEqual(2000)
  state.notes.set(visit.id, { note: latestNote, version: 1 })
  await save.click()
  const latest = dialog.getByRole('region', { name: 'Latest saved note' })
  await expect(latest).toBeVisible()
  expect(await latest.locator('p').textContent()).toBe(latestNote)
  await expect(dialog.getByLabel('Your draft')).toHaveValue(draft)
  await expect(save).toHaveCount(0)
  await latest.focus()
  await latest.press('ArrowDown')
  await expect.poll(() => latest.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  const keep = dialog.getByRole('button', { name: 'Keep my draft' })
  await keep.scrollIntoViewIfNeeded()
  await capture(page, 'conflict')
  await keep.click()
  await expect(field).toBeFocused()
  expect(state.writes.map(note => note.version)).toEqual([0])
  await save.click()
  await expect(dialog.getByText('Visit note saved.')).toBeVisible()
  await field.clear()
  await save.click()
  await expect(dialog.getByText('Visit note cleared.')).toBeVisible()
  expect(state.notes.get(visit.id)).toEqual({ note: null, version: 3 })
  expect(state.writes.map(note => note.version)).toEqual([0, 1, 2])
  const clientHistory = await history(page)
  const row = clientHistory.getByRole('listitem').filter({ hasText: past.serviceName })
  await row.getByRole('button', { name: 'Visit notes', exact: true }).click()
  await expect(row.getByLabel('Private visit note')).toHaveValue(earlierNote)
  await capture(page, 'history')
})

test('reception can open regular booking history without access to private visit notes', async ({ page }) => {
  const state = await fixture(page, 'Receptionist')
  const dialog = await diary(page)
  await expect(dialog.getByText(visit.serviceName)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Visit notes', exact: true })).toHaveCount(0)
  const clientHistory = await history(page)
  await expect(clientHistory.getByRole('button', { name: 'View follow-ups' })).toBeVisible()
  await expect(clientHistory.getByRole('button', { name: 'Visit notes', exact: true })).toHaveCount(0)
  expect(state.reads).toHaveLength(0)
})
