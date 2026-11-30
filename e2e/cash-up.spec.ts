import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const date = '2026-11-09', now = date + 'T16:00:00+02:00'
type Method = { method: string; received: number; reversed: number; expected: number; counted: number | null; difference: number | null }
type Snapshot = { openingFloat: number; cashIn: number; cashOut: number; methods: Method[]; payments: { id: string; appointmentId: string; reference: string; clientName: string; kind: string; method: string; amount: number; recordedBy: string; recordedAt: string }[] }
type Event = { id: string; version: number; kind: string; amount: number; reason: string; recordedBy: string; recordedAt: string; snapshot: Snapshot | null }
type Data = { date: string; state: string; version: number; totals: Snapshot; history: Event[] }
async function capture(page: Page, name: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/cash-up-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function fixture(page: Page, options: { role?: string; failRead?: boolean; failMovement?: boolean; loseMovement?: boolean; long?: boolean; empty?: boolean } = {}) {
  await page.clock.setFixedTime(new Date(now))
  const payments = options.empty ? [] : [{ id: 'p1', appointmentId: 'visit-1', reference: 'SS-SYNTHETIC', clientName: options.long ? 'LongFictionalClient'.repeat(6) : 'Fictional Cash-up Client', kind: 'Payment', method: 'Cash', amount: 100, recordedBy: 'Synthetic Receptionist', recordedAt: now }]
  const d: Data = { date, state: 'Not started', version: 0, totals: { openingFloat: 0, cashIn: 0, cashOut: 0, methods: ['Cash', 'Card', 'Eft'].map(method => ({ method, received: method === 'Cash' && !options.empty ? 100 : 0, reversed: 0, expected: method === 'Cash' && !options.empty ? 100 : 0, counted: null, difference: null })), payments }, history: [] }
  const state = { d, failRead: options.failRead ?? false, failMovement: options.failMovement ?? false, loseMovement: options.loseMovement ?? false, movementRequests: [] as string[], servedDates: [] as string[] }
  const requests = new Set<string>()
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2026-11-09T22:00:00Z', name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
    if (path.startsWith('/api/salon/cash-up/')) {
      if (state.failRead && request.method() === 'GET') return route.fulfill({ status: 503, json: { title: 'Cash-up unavailable. Try again.' } })
      const parts = path.split('/'), action = parts[5]
      if (action === 'export') return route.fulfill({ json: { fileName: `cash-up-${date}-v${d.version}.csv`, csv: 'Cash-up date,State\r\n' + date + ',' + d.state } })
      if (request.method() === 'GET') { state.servedDates.push(parts[4]); return route.fulfill({ json: { ...d, date: parts[4] } }) }
      const input = request.postDataJSON()
      if (action === 'movements') state.movementRequests.push(input.requestId)
      if (requests.has(input.requestId)) return route.fulfill({ json: d })
      if (action === 'movements' && state.failMovement) { state.failMovement = false; return route.fulfill({ status: 503, json: { title: 'Connection interrupted. Review history and retry.' } }) }
      if (action !== 'open' && input.version !== d.version) return route.fulfill({ status: 409, json: { title: 'Cash-up has changed. Refresh and review the latest totals.' } })
      d.version++
      let kind = '', amount = 0, snapshot: Snapshot | null = null
      if (action === 'open') { d.state = 'Open'; d.totals.openingFloat = input.openingFloat; d.totals.methods[0].expected += input.openingFloat; kind = 'Open'; amount = input.openingFloat }
      if (action === 'movements') { amount = input.amount; kind = input.cashIn ? 'CashIn' : 'CashOut'; if (input.cashIn) d.totals.cashIn += amount; else d.totals.cashOut += amount; d.totals.methods[0].expected += input.cashIn ? amount : -amount }
      if (action === 'close') { d.state = 'Closed'; kind = 'Close'; d.totals.methods.forEach((m, i) => { m.counted = [input.countedCash, input.confirmedCard, input.confirmedEft][i]; m.difference = m.counted! - m.expected }); snapshot = structuredClone(d.totals) }
      if (action === 'reopen') { d.state = 'Open'; kind = 'Reopen'; d.totals.methods.forEach(m => { m.counted = null; m.difference = null }) }
      d.history.push({ id: 'event-' + d.version, version: d.version, kind, amount, reason: input.reason ?? input.explanation ?? 'Opening float', recordedBy: options.long ? 'LongFictionalReceptionist'.repeat(5) : 'Synthetic Receptionist', recordedAt: now, snapshot }); requests.add(input.requestId)
      if (action === 'movements' && state.loseMovement) { state.loseMovement = false; return route.fulfill({ status: 503, json: { title: 'Response interrupted after saving. Review history.' } }) }
      return route.fulfill({ json: d })
    }
    throw new Error(`Unexpected cash-up request ${request.method()} ${path}`)
  })
  return state
}
async function start(page: Page, amount = '200') { await page.getByLabel('Opening float (ZAR)').fill(amount); await page.getByRole('button', { name: 'Start cash-up', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Count and close' })).toBeVisible() }
async function counts(page: Page, cash: string) { await page.getByLabel('Counted cash (ZAR)').fill(cash); await page.getByLabel('Confirmed card (ZAR)').fill('0'); await page.getByLabel('Confirmed EFT (ZAR)').fill('0') }

test('daily cash-up starts, records movements, closes, exports and reopens across sizes', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/cash-up'); await expect(page.getByRole('heading', { name: 'Daily cash-up.' })).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'start')
    await start(page); await page.getByLabel('Movement amount (ZAR)').fill('30'); await page.getByLabel('Movement reason').fill('Petty cash expense'); await page.getByRole('button', { name: 'Record cash movement' }).click(); await expect(page.getByRole('status')).toContainText('Cash movement recorded')
    expect(state.d.totals.methods[0].expected).toBe(270); await counts(page, '265'); await page.getByLabel('Discrepancy explanation').fill('Cash short by five rand'); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'variance')
    await page.getByRole('button', { name: 'Close day', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Saved closing totals' })).toBeVisible(); expect(state.d.totals.methods[0].difference).toBe(-5)
    await page.getByText('View this closing report', { exact: true }).click(); await expect(page.getByText('Expected', { exact: false }).last()).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'closed')
    const downloaded = page.waitForEvent('download'); await page.getByRole('button', { name: 'Export daily report' }).click(); expect((await downloaded).suggestedFilename()).toBe(`cash-up-${date}-v3.csv`)
    await page.getByLabel('Reason for reopening').fill('Review the cash discrepancy'); await page.getByRole('button', { name: 'Reopen day', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Day reopened'); expect(state.d.history[2].snapshot!.methods[0].expected).toBe(270); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'reopened')
  }
})
test('failed movement and lost committed response preserve the same retry identity and draft', async ({ page }) => {
  for (const lost of [false, true]) {
    await page.unrouteAll(); const state = await fixture(page, { failMovement: !lost, loseMovement: lost }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/cash-up'); await start(page, '0')
    await page.getByLabel('Movement amount (ZAR)').fill('10'); await page.getByLabel('Movement reason').fill('Petty cash expense'); await page.getByRole('button', { name: 'Record cash movement' }).click(); await expect(page.getByRole('alert')).toBeVisible(); await expect(page.getByLabel('Movement amount (ZAR)')).toHaveValue('10')
    await capture(page, lost ? 'lost-response' : 'write-error'); await page.getByRole('button', { name: 'Record cash movement' }).click(); await expect(page.getByRole('status')).toContainText('Cash movement recorded'); expect(state.movementRequests[0]).toBe(state.movementRequests[1]); expect(state.d.history.filter(e => e.kind === 'CashOut')).toHaveLength(1); await fits(page)
  }
})
test('receptionist can close but only owners have a reopening form; stylist cannot access cash-up', async ({ page }) => {
  await fixture(page, { role: 'Receptionist' }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/cash-up'); await start(page, '0'); await counts(page, '100'); await page.getByRole('button', { name: 'Close day', exact: true }).click(); await expect(page.getByText('Ask an owner to reopen the day if a correction is needed.')).toBeVisible(); await expect(page.getByLabel('Reason for reopening')).toHaveCount(0); await capture(page, 'receptionist-closed'); await fits(page)
  await page.unrouteAll(); await fixture(page, { role: 'Stylist' }); await page.goto('/app/cash-up'); await expect(page.getByRole('heading', { name: 'This page is for salon owners' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Start cash-up', exact: true })).toHaveCount(0)
})
test('read errors recover and empty and long content fit on phones', async ({ page }) => {
  const state = await fixture(page, { failRead: true, empty: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/cash-up'); await expect(page.getByRole('alert')).toContainText('Cash-up unavailable'); await capture(page, 'read-error'); state.failRead = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'No payment entries', exact: true })).toBeVisible(); await capture(page, 'empty'); await fits(page)
  await page.unrouteAll(); await fixture(page, { long: true }); await page.goto('/app/cash-up'); await start(page); await fits(page); await capture(page, 'long')
})
test('date navigation reloads the selected date and cash-up is discoverable in the menu', async ({ page }) => {
  const state = await fixture(page); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/cash-up'); await expect(page.getByLabel('Cash-up date (SAST)')).toHaveValue(date); await page.getByLabel('Cash-up date (SAST)').fill('2026-11-08'); await expect.poll(() => state.servedDates.at(-1)).toBe('2026-11-08'); await page.getByRole('button', { name: 'Open navigation' }).click(); await expect(page.getByRole('link', { name: 'Cash-up', exact: true })).toBeVisible(); await page.getByRole('link', { name: 'Cash-up', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Daily cash-up.' })).toBeVisible()
})
test('closing requires every counted total and an explanation for a discrepancy', async ({ page }) => {
  const state = await fixture(page); await page.goto('/app/cash-up'); await start(page, '0'); await page.getByRole('button', { name: 'Close day', exact: true }).click(); expect(state.d.state).toBe('Open'); await counts(page, '95'); await page.getByRole('button', { name: 'Close day', exact: true }).click(); expect(state.d.state).toBe('Open'); await page.getByLabel('Discrepancy explanation').fill('Cash short by five rand'); await page.getByRole('button', { name: 'Close day', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Day closed', exact: true, level: 2 })).toBeVisible()
})
