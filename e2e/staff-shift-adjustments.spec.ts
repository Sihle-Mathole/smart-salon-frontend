import { expect, test, type Page } from '@playwright/test'

const saturday = '2026-11-28'
const endpoint = '/api/salon/staff/stylist/shift-adjustments'
const hours = { start: '09:00:00', end: '13:00:00', breakStart: '11:00:00', breakEnd: '11:30:00' }
const savedShift = { date: saturday, ...hours }

async function fixture(page: Page, { role = 'Owner', hasShift = false, conflict = false, restoreGate }:
  { role?: string; hasShift?: boolean; conflict?: boolean; restoreGate?: Promise<void> } = {}) {
  await page.clock.setFixedTime(new Date('2026-11-24T10:00:00+02:00'))
  const state = { adjustments: hasShift ? [savedShift] : [], writes: [] as { method: string; body: unknown }[] }
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic Owner', role,
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null,
    } })
    if (path === '/api/salon/staff') return route.fulfill({ json: [{
      id: 'stylist', name: 'Leah Mohale', title: 'Braider', active: true, color: '#245849',
      serviceIds: ['braids'], membershipId: 'staff-membership',
      workingHours: [1, 2, 3, 4, 5].map(day => ({ day, start: '10:00:00', end: '17:00:00', breakStart: null, breakEnd: null })),
    }] })
    if (path === '/api/salon/services') return route.fulfill({ json: [{ id: 'braids', name: 'Braids', active: true }] })
    if (path === endpoint) return route.fulfill({ json: {
      adjustments: state.adjustments,
      salonHours: [1, 2, 3, 4, 5, 6].map(day => ({ day, open: '09:00:00', close: '18:00:00' })),
    } })
    if (path === `${endpoint}/${saturday}`) {
      const method = request.method()
      const body = request.postDataJSON()
      state.writes.push({ method, body })
      if (method === 'DELETE') await restoreGate
      if (conflict) return route.fulfill({ status: 409, json: {
        title: 'Reschedule or cancel the affected appointments before changing these hours.',
        appointments: [{
          id: 'visit', reference: 'SS-EXAMPLE', customerName: 'Amara Dlamini', serviceName: 'Braids',
          start: `${saturday}T09:00:00+02:00`, end: `${saturday}T10:00:00+02:00`,
        }],
      } })
      state.adjustments = method === 'PUT' ? [{ ...body, date: saturday }] : []
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: [] })
  })
  return state
}

const shiftDialog = (page: Page) => page.getByRole('dialog', { name: 'Adjust hours for a date' })

async function capture(page: Page, state: string) {
  if (!process.env.CAPTURE_STAFF_SHIFTS) return
  await page.evaluate(() => document.fonts.ready)
  const base = `.impeccable/review/one-off-shifts-${state}-${page.viewportSize()!.width}`
  await shiftDialog(page).screenshot({ path: `${base}.png`, animations: 'disabled' })
  await page.screenshot({ path: `${base}-context.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`owner adds one Saturday and can restore the usual hours at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const restore = width === 320 ? Promise.withResolvers<void>() : undefined
    const state = await fixture(page, { restoreGate: restore?.promise })
    await page.goto('/app/staff')
    const trigger = page.getByRole('button', { name: 'Adjust hours for a date' })
    await trigger.click({ timeout: 15_000 })
    const dialog = shiftDialog(page)
    await expect(dialog.getByLabel('Date', { exact: true })).toHaveValue('2026-11-24')
    await expect(dialog.getByLabel('Shift starts')).toHaveValue('10:00')
    await dialog.getByLabel('Date', { exact: true }).fill(saturday)
    await expect(dialog.getByText('Day off', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('Shift starts')).toHaveValue('09:00')
    await dialog.getByLabel('Shift ends').fill('13:00')
    await dialog.getByLabel('Break starts').fill('11:00')
    await dialog.getByLabel('Break ends').fill('11:30')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
    expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
    await capture(page, 'editor')
    await dialog.getByRole('button', { name: 'Save shift' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Shift saved for Saturday, 28 November 2026.')
    expect(state.writes).toEqual([{ method: 'PUT', body: hours }])
    const upcoming = dialog.getByRole('region', { name: 'Upcoming adjustments' })
    await expect(upcoming.getByRole('button', { name: /Saturday, 28 November/ })).toBeVisible()
    await capture(page, 'saved')
    if (width === 320) {
      await page.setViewportSize({ width, height: 640 })
      await dialog.locator('.dialog-body').evaluate(body => { body.scrollTop = 0 })
      const modal = (await dialog.boundingBox())!
      for (const name of ['Save shift', 'Restore usual hours']) {
        const action = (await dialog.getByRole('button', { name }).boundingBox())!
        expect(action.y + action.height).toBeLessThanOrEqual(modal.y + modal.height + 1)
        expect(action.y).toBeGreaterThan(modal.y)
      }
      await capture(page, 'saved-short')
      await page.setViewportSize({ width, height: 900 })
    }
    await dialog.getByLabel('Date', { exact: true }).fill('2026-12-05')
    await expect(dialog.getByText('Day off', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Restore usual hours' })).toHaveCount(0)
    await upcoming.getByRole('button', { name: /Saturday, 28 November/ }).click()
    await expect(dialog.getByLabel('Shift ends')).toHaveValue('13:00')
    try {
      await dialog.getByRole('button', { name: 'Restore usual hours' }).click()
      if (restore) {
        await expect(dialog.getByRole('button', { name: 'Restoring…' })).toBeDisabled()
        await expect(dialog.getByRole('button', { name: 'Save shift' })).toBeDisabled()
        await capture(page, 'restoring')
      }
    } finally {
      restore?.resolve()
    }
    await expect(dialog.getByRole('status')).toHaveText('Usual hours restored for Saturday, 28 November 2026.')
    await expect(dialog.getByLabel('Date', { exact: true })).toBeFocused()
    await expect(upcoming).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Close dialog' }).press('Enter')
    await expect(trigger).toBeFocused()
  })
}

test('booking conflicts link to the affected appointment and preserve the draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  const state = await fixture(page, { hasShift: true, conflict: true })
  await page.goto('/app/staff')
  await page.getByRole('button', { name: 'Adjust hours for a date' }).click({ timeout: 15_000 })
  const dialog = shiftDialog(page)
  await dialog.getByRole('button', { name: /Saturday, 28 November/ }).click()
  await dialog.getByLabel('Shift starts').fill('10:00')
  await dialog.getByRole('button', { name: 'Save shift' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Reschedule or cancel the affected appointments')
  const link = dialog.getByRole('link', { name: /Amara Dlamini.*Braids/ })
  await expect(link).toHaveAttribute('href', `/app/appointments?date=${saturday}&appointment=visit`)
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(dialog.getByLabel('Shift starts')).toHaveValue('10:00')
  await link.scrollIntoViewIfNeeded()
  await capture(page, 'conflict')
  await dialog.getByRole('button', { name: 'Restore usual hours' }).click()
  await expect(link).toBeVisible()
  expect(state.writes.map(write => write.method)).toEqual(['PUT', 'DELETE'])
})

test('invalid break and a closed date are handled in the editor', async ({ page }) => {
  const state = await fixture(page)
  await page.goto('/app/staff')
  await page.getByRole('button', { name: 'Adjust hours for a date' }).click({ timeout: 15_000 })
  const dialog = shiftDialog(page)
  await dialog.getByLabel('Date', { exact: true }).fill(saturday)
  await dialog.getByLabel('Break starts').fill('12:00')
  await dialog.getByRole('button', { name: 'Save shift' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Enter both break times')
  await dialog.getByLabel('Date', { exact: true }).fill('2026-11-29')
  await expect(dialog.getByText('Closed', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save shift' })).toHaveCount(0)
  expect(state.writes).toHaveLength(0)
})

test('reception can see Team without the edit action', async ({ page }) => {
  await fixture(page, { role: 'Receptionist' })
  await page.goto('/app/staff')
  await expect(page.getByRole('heading', { name: 'Leah Mohale' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Adjust hours for a date' })).toHaveCount(0)
})
