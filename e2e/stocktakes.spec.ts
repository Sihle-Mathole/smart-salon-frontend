import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
async function setup(page: Page) {
  let take: {id:string;reference:string;status:string;version:number;recordedBy:string;recordedAt:string;lines:{productId:string;name:string;sku:string;expected:number;current:number;counted:number|null;reason:string;changed:boolean}[];history:{kind:string;recordedBy:string;recordedAt:string}[]} | null = null
  let stock = 20, changed = false
  const name = 'Synthetic shampoo'
  await page.route('**/api/**', async r => {
    const p = new URL(r.request().url()).pathname, method = r.request().method(), input = method === 'POST' && r.request().postData() ? r.request().postDataJSON() : null
    if (p.endsWith('/auth/refresh')) return r.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2099-01-01', name: 'Synthetic owner', role: 'Owner', salonName: 'Synthetic studio', salonSlug: 'synthetic', staffId: null } })
    if (p.endsWith('/products')) return r.fulfill({ json: [{ id: 'p1', name, sku: 'TEST', price: 100, cost: 50, stock, active: true, version: 1, lowStockThreshold: 2, lowStock: false }] })
    if (p.endsWith('/appointments')) return r.fulfill({ json: [] })
    if (p === '/api/salon/stocktakes') {
      if (method === 'GET') return r.fulfill({ json: take ? [take] : [] })
      take = { id: 's1', reference: 'ST-SYNTHETIC', status: 'Draft', version: 1, recordedBy: 'Synthetic owner', recordedAt: new Date().toISOString(), lines: [{ productId: 'p1', name, sku: 'TEST', expected: stock, current: stock, counted: null, reason: '', changed: false }], history: [] }
      return r.fulfill({ json: take })
    }
    if (p.startsWith('/api/salon/stocktakes/s1') && take) {
      if (method === 'GET') { take.lines[0].changed = changed; take.lines[0].current = stock; return r.fulfill({ json: take }) }
      const action = p.split('/').at(-1)
      if (action === 'save') Object.assign(take.lines[0], input.counts[0])
      if (action === 'confirm') { if (changed) return r.fulfill({ status: 409, json: { title: 'Products changed during counting. Refresh changed products and recount them.' } }); stock = take.lines[0].counted; take.status = 'Confirmed'; take.lines[0].current = stock }
      if (action === 'refresh') { take.lines[0] = { ...take.lines[0], expected: stock, current: stock, counted: null, reason: '', changed: false }; changed = false }
      if (action === 'cancel') take.status = 'Cancelled'
      take.version++; take.history.push({ kind: action, recordedBy: 'Synthetic owner', recordedAt: new Date().toISOString() }); return r.fulfill({ json: take })
    }
    throw new Error('Unexpected synthetic request ' + p)
  })
  return { change: () => { changed = true; stock = 19 }, stock: () => stock }
}
async function shot(page: Page, name: string) { await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0, 0) }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy(); await mkdir('.impeccable/review', { recursive: true }); await page.screenshot({ path: `.impeccable/review/stocktake-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
for (const width of [320, 390, 768, 1440]) test(`stocktake saved counts and confirmation ${width}`, async ({ page }) => {
  const state = await setup(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/stocktakes'); await expect(page.getByRole('heading', { name: 'No stocktakes on this page' })).toBeVisible(); await shot(page, 'register'); await page.getByRole('button', { name: 'Start stocktake', exact: true }).click(); await page.getByRole('checkbox').check(); await shot(page, 'selection'); await page.getByRole('button', { name: 'Start count (1)' }).click()
  await expect(page.getByText('Not counted', { exact: true })).toBeVisible(); await page.getByLabel('Physical count for Synthetic shampoo').fill('18'); await page.getByLabel('Discrepancy reason for Synthetic shampoo').fill('Two bottles damaged'); await expect(page.getByRole('button', { name: 'Confirm stock adjustments' })).toBeDisabled(); await page.getByRole('button', { name: 'Save counts', exact: true }).click(); await expect(page.getByRole('button', { name: 'Confirm stock adjustments' })).toBeEnabled(); expect(state.stock()).toBe(20); await shot(page, 'draft')
  await page.getByRole('button', { name: 'Confirm stock adjustments' }).click(); await expect(page.getByText('ST-SYNTHETIC · Confirmed')).toBeVisible(); expect(state.stock()).toBe(18); await shot(page, 'confirmed')
})
test('changed stock requires refresh and recount and cancellation preserves stock', async ({ page }) => {
  const state = await setup(page); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/stocktakes'); await page.getByRole('button', { name: 'Start stocktake', exact: true }).click(); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Start count (1)' }).click(); await page.getByLabel('Physical count for Synthetic shampoo').fill('18'); await page.getByLabel('Discrepancy reason for Synthetic shampoo').fill('Damage'); await page.getByRole('button', { name: 'Save counts', exact: true }).click(); await expect(page.getByRole('button', { name: 'Confirm stock adjustments' })).toBeEnabled(); state.change(); await page.getByRole('button', { name: 'Confirm stock adjustments' }).click(); await expect(page.getByRole('alert')).toContainText('changed during counting'); await page.getByRole('button', { name: 'Check current stock' }).click(); await page.getByRole('button', { name: 'Refresh changed products' }).click(); await expect(page.getByLabel('Physical count for Synthetic shampoo')).toHaveValue(''); await shot(page, 'recount'); await page.getByRole('button', { name: 'Cancel stocktake', exact: true }).click(); await page.getByLabel('Cancellation reason').fill('Count postponed'); await page.getByRole('button', { name: 'Confirm cancellation' }).click(); await expect(page.getByText('ST-SYNTHETIC · Cancelled')).toBeVisible(); expect(state.stock()).toBe(19)
})
