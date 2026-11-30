import { expect, test, type Page } from '@playwright/test'
import type { SeriesVisit } from '../src/components/AppointmentSeries'
import { dateKey, longDate, shiftDate, today } from '../src/lib/format'

const firstDay = shiftDate(today(), 2)
const path = '/api/salon/appointments/first/series'
type Selection = { id: string; version: number; start?: string }

async function fixture(page: Page) {
  let visits: SeriesVisit[] = [
    { id: 'past', date: shiftDate(firstDay, -7) },
    { id: 'first', date: firstDay },
    { id: 'second', date: shiftDate(firstDay, 7) },
    { id: 'third', date: shiftDate(firstDay, 14) },
  ].map(({ id, date }) => ({
    id, reference: `SS-${id.toUpperCase()}`, serviceName: 'Wash and style', staffName: 'Ava Nkosi',
    start: `${date}T10:00:00+02:00`, end: `${date}T11:00:00+02:00`,
    status: id === 'past' ? 'Completed' : 'Confirmed', version: 1, canChange: id !== 'past',
  }))
  const saves: { action: string; visits: Selection[] }[] = []
  let firstMove = true
  await page.route('**/api/**', route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (pathname === '/api/auth/refresh') return route.fulfill({ json: {
      accessToken: 'synthetic', expiresAt: '2099-01-01T00:00:00Z', name: 'Synthetic staff', role: 'Receptionist',
      salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio',
    } })
    if (pathname === '/api/salon/appointments') return route.fulfill({ json: visits
      .filter(visit => dateKey(visit.start) === searchParams.get('from'))
      .map(visit => ({ ...visit, customerName: 'Synthetic Client', serviceId: 'hair', staffId: 'ava',
        staffColor: '#245849', price: 350, mobile: null, hasSeries: true })),
    })
    if (pathname === path) return route.fulfill({ json: visits })
    if (pathname === path + '/preview') {
      const { visits: selected } = request.postDataJSON() as { visits: Selection[] }
      return route.fulfill({ json: selected.map(visit => ({
        id: visit.id, start: visit.start, end: visit.start,
        conflict: visit.id === 'second' && visit.start?.includes('T11:00') ? 'This specialist already has an appointment at that time.' : null,
      })) })
    }
    if (pathname === path + '/reschedule' || pathname === path + '/cancel') {
      const { visits: selected } = request.postDataJSON() as { visits: Selection[] }
      const action = pathname.split('/').pop()!
      if (action === 'reschedule' && firstMove) {
        firstMove = false
        visits = visits.map(visit => visit.id === 'second'
          ? { ...visit, version: 2, start: visit.start.replace('T10:00', 'T10:15'), end: visit.end.replace('T11:00', 'T11:15') }
          : visit)
        return route.fulfill({ status: 409, json: { title: 'A selected visit changed or has already started.' } })
      }
      saves.push({ action, visits: selected })
      visits = visits.map(visit => {
        const change = selected.find(candidate => candidate.id === visit.id)
        if (!change) return visit
        return action === 'cancel' ? { ...visit, status: 'Cancelled', canChange: false, version: visit.version + 1 }
          : { ...visit, start: change.start!, end: new Date(Date.parse(change.start!) + 3_600_000).toISOString(),
            version: visit.version + 1 }
      })
      return route.fulfill({ json: visits })
    }
    return route.fulfill({ json: [] })
  })
  return saves
}

async function capture(page: Page, state: string, width: number) {
  if (!process.env.CAPTURE_SERIES) return
  await page.evaluate(async () => { await document.fonts.ready })
  await page.screenshot({ path: `../.local/appointment-series-review/${state}-${width}.png`, animations: 'disabled' })
}

for (const width of [320, 768, 1440]) {
  test(`manage upcoming series visits from appointment details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const saves = await fixture(page)
    const calendar = width === 1440
    await page.goto(`/app/${calendar ? 'calendar' : 'appointments'}?date=${firstDay}`)
    await page.getByRole('button', { name: calendar ? /Synthetic Client/ : "Manage Synthetic Client's appointment" }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'View series' }).click()
    await expect(dialog.getByRole('heading', { name: 'Visits in this series' })).toBeFocused()
    await expect(dialog.getByRole('listitem')).toHaveCount(4)
    await expect(dialog.getByText('Completed', { exact: true })).toBeVisible()
    await capture(page, 'visits', width)

    await dialog.getByRole('button', { name: 'Reschedule upcoming visits' }).click()
    await expect(dialog.getByRole('checkbox')).toHaveCount(3)
    await dialog.getByLabel('New time for selected visits').fill('11:00')
    await dialog.getByRole('button', { name: 'Check availability' }).click()
    const conflict = dialog.getByText('This specialist already has an appointment at that time.')
    await expect(conflict).toBeVisible()
    await conflict.scrollIntoViewIfNeeded()
    expect(await dialog.locator('.appointment-series').evaluate(section => {
      const content = section.querySelector('.series-content')!.getBoundingClientRect()
      const footer = section.querySelector('.series-footer')!.getBoundingClientRect()
      return content.bottom <= footer.top
    })).toBe(true)
    await expect(dialog.getByRole('button', { name: 'Save new times' })).toHaveCount(0)
    await capture(page, 'conflict', width)
    const adjust = dialog.getByRole('button', { name: 'Adjust visit for SS-SECOND' })
    await dialog.getByRole('checkbox', { name: /SS-SECOND/ }).focus()
    await page.keyboard.press('Tab')
    await expect(adjust).toBeFocused()
    await expect(adjust).toHaveCSS('outline-color', 'rgb(106, 134, 92)')
    await capture(page, 'focus', width)
    await adjust.click()
    await dialog.getByLabel('Time for SS-SECOND').fill('11:30')
    await dialog.getByRole('button', { name: 'Close time editor for SS-SECOND' }).click()
    await dialog.getByRole('button', { name: 'Check availability' }).click()
    await expect(dialog.getByText('All selected visits are available.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Save new times' }).click()
    await expect(dialog.getByRole('button', { name: 'Review current visits' })).toBeVisible()
    await capture(page, 'stale', width)
    await dialog.getByRole('button', { name: 'Review current visits' }).click()
    await expect(dialog.getByText(/10:15 – 11:15/)).toBeVisible()
    await dialog.getByRole('button', { name: 'Check availability' }).click()
    await dialog.getByRole('button', { name: 'Save new times' }).click()
    await expect(dialog.getByText('Series updated.')).toBeVisible()
    expect(saves[0].visits.map(visit => visit.start?.slice(11, 16))).toEqual(['11:00', '11:30', '11:00'])
    expect(saves[0].visits.find(visit => visit.id === 'second')?.version).toBe(2)

    await dialog.getByRole('button', { name: 'Cancel upcoming visits' }).click()
    await dialog.getByRole('checkbox', { name: /SS-THIRD/ }).uncheck()
    await dialog.getByRole('button', { name: 'Review cancellations (2)' }).click()
    const confirmation = dialog.getByRole('list', { name: 'Visits to cancel' })
    await expect(confirmation.getByRole('listitem')).toHaveCount(2)
    await expect(confirmation.getByText(longDate(firstDay))).toBeVisible()
    await expect(confirmation.getByText(longDate(shiftDate(firstDay, 7)))).toBeVisible()
    expect(saves).toHaveLength(1)
    await capture(page, 'cancel', width)
    await dialog.getByRole('button', { name: 'Cancel 2 visits' }).click()
    await expect(dialog.getByText('Cancelled 2 visits.')).toBeVisible()
    expect(saves[1].visits.map(visit => visit.id)).toEqual(['first', 'second'])
    await expect(dialog.getByText('Cancelled', { exact: true })).toHaveCount(2)
    await dialog.getByRole('button', { name: 'Appointment details' }).click()
    await expect(dialog.getByRole('button', { name: 'View series' })).toBeFocused()
    await expect(dialog.getByText('Cancelled', { exact: true })).toBeVisible()
  })
}
