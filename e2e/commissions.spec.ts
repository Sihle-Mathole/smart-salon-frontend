import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const now = '2026-11-09T16:00:00+02:00'
type Payout = { id: string; kind: string; amount: number; method: string; paidOn: string; reference: string; recordedBy: string; recordedAt: string; reversed: boolean }
async function capture(page: Page, name: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/commissions-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function fixture(page: Page, options: { role?: string; empty?: boolean; negative?: boolean; failRead?: boolean; lostPayout?: boolean; long?: boolean } = {}) {
  await page.clock.setFixedTime(new Date(now))
  const s = { staffId: 'staff-1', name: options.long ? 'LongFictionalStylist'.repeat(6) : 'Synthetic Stylist', active: true, percent: 10, earned: options.empty ? 0 : 50, adjustments: options.negative ? 50 : 0, netEarned: options.empty || options.negative ? 0 : 50, paid: options.negative ? 20 : 0, balance: options.empty ? 0 : options.negative ? -20 : 50 }
  const d = { summary: s, rateVersion: 1, entries: options.empty ? [] : [{ id: 'e1', kind: 'Earning', reference: 'SS-SYNTHETIC', serviceName: options.long ? 'LongServiceWithoutSpaces'.repeat(6) : 'Wash and style', paymentAmount: 500, percent: 10, amount: 50, recordedAt: now }], payouts: [] as Payout[], rateChanges: [] as { previousPercent: number; percent: number; recordedBy: string; recordedAt: string }[], moreEntries: false, morePayouts: false }
  if (options.negative) { d.entries.unshift({ ...d.entries[0], id: 'adjustment-1', kind: 'Adjustment', amount: -50 }); d.payouts.push({ id: 'past-payout', kind: 'Payout', amount: 20, method: 'Eft', paidOn: '2026-11-09', reference: 'Synthetic earlier payout', recordedBy: 'Synthetic Owner', recordedAt: now, reversed: false }) }
  const state = { d, failRead: options.failRead ?? false, lostPayout: options.lostPayout ?? false, requests: [] as string[], paths: [] as string[], failExport: false }
  const saved = new Set<string>()
  await page.route('**/api/**', async route => {
    const r = route.request(), path = new URL(r.url()).pathname; state.paths.push(path)
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2026-11-09T23:00:00Z', name: 'Synthetic User', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: options.role === 'Stylist' ? 'staff-1' : null } })
    if (state.failRead && r.method() === 'GET') return route.fulfill({ status: 503, json: { title: 'Earnings unavailable. Try again.' } })
    if (path === '/api/salon/commissions') return route.fulfill({ json: [s, { ...s, staffId: 'staff-2', name: 'Second Fictional Stylist', percent: 0, earned: 0, netEarned: 0, adjustments: 0, paid: 0, balance: 0, active: false }] })
    if (path === '/api/salon/commissions/staff-2') return route.fulfill({ json: { ...d, summary: { ...s, staffId: 'staff-2', name: 'Second Fictional Stylist', active: false } } })
    if (path === '/api/salon/commissions/staff-1' || path === '/api/salon/commissions/mine') return route.fulfill({ json: d })
    const input = r.postDataJSON()
    if (path.endsWith('/payouts')) state.requests.push(input.requestId)
    if (saved.has(input.requestId)) return route.fulfill({ json: d })
    if (path.endsWith('/rate')) { d.rateChanges.unshift({ previousPercent: s.percent, percent: input.percent, recordedBy: 'Synthetic Owner', recordedAt: now }); s.percent = input.percent; d.rateVersion++ }
    else if (path.endsWith('/payouts')) { d.payouts.unshift({ id: 'payout-1', kind: 'Payout', amount: input.amount, method: input.method, paidOn: input.paidOn, reference: input.reference, recordedBy: 'Synthetic Owner', recordedAt: now, reversed: false }); s.paid += input.amount; s.balance -= input.amount }
    else if (path.endsWith('/reverse')) { const p = d.payouts.find(x => x.id === path.split('/').at(-2))!; p.reversed = true; d.payouts.unshift({ ...p, id: 'reverse-1', kind: 'Reversal', amount: -p.amount, reference: input.reason, reversed: false }); s.paid -= p.amount; s.balance += p.amount }
    else throw new Error(`Unexpected commissions request ${r.method()} ${path}`)
    saved.add(input.requestId)
    if (path.endsWith('/payouts') && state.lostPayout) { state.lostPayout = false; return route.fulfill({ status: 503, json: { title: 'Response lost after saving. Review payout history.' } }) }
    return route.fulfill({ json: d })
  })
  return state
}
async function payout(page: Page, amount = '20') { await page.getByLabel('Payout amount (ZAR)').fill(amount); await page.getByLabel('Payout reference or note').fill('Synthetic transfer reference'); await page.getByRole('button', { name: 'Record payout', exact: true }).click() }

test('owner changes future rate, records partial payout and corrects the record across sizes', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/commissions'); await expect(page.getByRole('heading', { name: 'Lifetime earnings' })).toBeVisible(); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'owner')
    await page.getByLabel('Commission percentage').fill('20'); await page.getByRole('button', { name: 'Save commission rate' }).click(); await expect(page.getByRole('status')).toContainText('future payments'); expect(state.d.entries[0].percent).toBe(10)
    await payout(page); await expect(page.getByRole('status')).toContainText('Payout recorded'); expect(state.d.summary.balance).toBe(30); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'paid')
    await page.getByRole('button', { name: 'Correct payout record' }).click(); await page.getByLabel('Payout correction reason').fill('Wrong payout method recorded'); await fits(page)
    if ([390, 1440].includes(width)) await capture(page, 'correction')
    await page.getByRole('button', { name: 'Reverse payout record', exact: true }).click(); await expect(page.getByRole('status')).toContainText('original remains'); expect(state.d.summary.balance).toBe(50); expect(state.d.payouts).toHaveLength(2); await fits(page)
  }
})
test('stylist only requests their own earnings and has no management controls', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll(); const state = await fixture(page, { role: 'Stylist' }); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/commissions'); await expect(page.getByRole('heading', { name: 'My earnings.' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Lifetime earnings' })).toBeVisible(); await expect(page.getByLabel('Team member')).toHaveCount(0); await expect(page.getByRole('button', { name: 'Save commission rate' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Record payout', exact: true })).toHaveCount(0); expect(state.paths.filter(x => x.startsWith('/api/salon/commissions'))).toEqual(['/api/salon/commissions/mine']); await capture(page, 'stylist'); await fits(page)
  }
})
test('negative balance is labelled as an adjustment and prevents another payout', async ({ page }) => {
  for (const width of [390, 1440]) { await page.unrouteAll(); await fixture(page, { negative: true }); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/commissions'); await expect(page.getByText('Adjustment to carry forward', { exact: true })).toBeVisible(); await expect(page.getByLabel('Payout amount (ZAR)')).toHaveCount(0); await expect(page.getByText(/Future earnings offset/)).toBeVisible(); await capture(page, 'negative'); await fits(page) }
})
test('lost committed payout response keeps draft and retry identity without duplicate payout', async ({ page }) => {
  const state = await fixture(page, { lostPayout: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/commissions'); await payout(page, '40'); await expect(page.getByRole('alert')).toContainText('Response lost'); await expect(page.getByLabel('Payout amount (ZAR)')).toHaveValue('40'); await capture(page, 'write-error'); await page.getByRole('button', { name: 'Record payout', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Payout recorded'); expect(state.requests[0]).toBe(state.requests[1]); expect(state.d.payouts).toHaveLength(1); await fits(page)
})
test('read error recovers and empty and long content remain usable', async ({ page }) => {
  const state = await fixture(page, { failRead: true, empty: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/commissions'); await expect(page.getByRole('alert')).toContainText('Earnings unavailable'); await capture(page, 'read-error'); state.failRead = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'No commission entries yet' })).toBeVisible(); await capture(page, 'empty'); await fits(page)
  await page.unrouteAll(); await fixture(page, { long: true }); await page.goto('/app/commissions'); await expect(page.getByRole('heading', { name: 'Lifetime earnings' })).toBeVisible(); await fits(page); await capture(page, 'long')
})
test('owner team selection changes details and receptionist is denied the page', async ({ page }) => {
  await fixture(page); await page.goto('/app/commissions'); await page.getByRole('link', { name: 'View selected earnings' }).focus(); await page.keyboard.press('Enter'); await expect(page.locator('#commission-details')).toBeFocused(); await page.getByLabel('Team member').selectOption('staff-2'); await expect(page.getByRole('heading', { name: 'Second Fictional Stylist', exact: true })).toBeVisible(); await expect(page).toHaveURL(/staff=staff-2/)
  await page.unrouteAll(); await fixture(page, { role: 'Receptionist' }); await page.goto('/app/commissions'); await expect(page.getByRole('heading', { name: 'This page is for salon owners' })).toBeVisible(); await expect(page.getByLabel('Commission percentage')).toHaveCount(0)
})
