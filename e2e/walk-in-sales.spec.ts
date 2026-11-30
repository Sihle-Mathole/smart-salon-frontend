import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import type { Product } from '../src/lib/inventory'

const product: Product = { id: 'product-1', name: 'Synthetic moisturising shampoo 250ml', sku: 'SHAMP-MOIST-250', price: 150, cost: 85, stock: 10, lowStockThreshold: 3, lowStock: false, active: true, version: 2 }
const now = new Date().toISOString()
type Payment = { id: string; kind: string; method: string; amount: number; reversed: boolean; recordedBy: string; recordedAt: string; note: string; receiptNumber: string; receiptEmail: string | null; emailStatus: string }
type Sale = { id: string; reference: string; clientName: string; receiptEmail: string | null; recordedBy: string; recordedAt: string; status: string; total: number; paid: number; balance: number; payments: Payment[]; basket: { id: string; status: string; total: number; lines: { name: string; sku: string; quantity: number; unitPrice: number; total: number }[]; recordedBy: string; recordedAt: string; returnedBy: string | null; returnReason: string | null } }
async function fixture(page: Page, options: { role?: string; failCreate?: boolean; empty?: boolean; failList?: boolean; long?: boolean } = {}) {
  const state = { product: structuredClone(product), sales: [] as Sale[], requests: [] as { requestId: string; customerId: string | null }[], failCreate: options.failCreate ?? false, failList: options.failList ?? false }
  if (options.long) state.product.name = 'LongSyntheticProductNameWithoutSpaces'.repeat(3)
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
    if (path === '/api/salon/products') return route.fulfill({ json: options.empty ? [] : [state.product] })
    if (path === '/api/salon/customers') return route.fulfill({ json: [{ id: 'client-1', name: 'Synthetic Buyer', mobile: '0820000789', email: 'synthetic@example.test' }] })
    if (path === '/api/salon/appointments') return route.fulfill({ json: [] })
    if (path === '/api/salon/walk-in-sales') {
      if (req.method() === 'GET') {
        if (state.failList) return route.fulfill({ status: 503, json: { title: 'Sales are temporarily unavailable.' } })
        const search = (url.searchParams.get('search') ?? '').toLowerCase(), rows = state.sales.filter(s => `${s.reference} ${s.clientName}`.toLowerCase().includes(search))
        return route.fulfill({ json: { items: rows, total: rows.length, offset: 0 } })
      }
      const input = req.postDataJSON(); state.requests.push(input)
      if (state.failCreate) { state.failCreate = false; return route.fulfill({ status: 503, json: { title: 'Connection interrupted. Retry the unchanged basket.' } }) }
      const lines = input.lines.map((l: { quantity: number }) => ({ name: state.product.name, sku: state.product.sku, quantity: l.quantity, unitPrice: state.product.price, total: state.product.price * l.quantity })), total = lines.reduce((s: number, l: { total: number }) => s + l.total, 0)
      const sale: Sale = { id: 'sale-' + (state.sales.length + 1), reference: 'WS-SYNTHETIC-' + (state.sales.length + 1), clientName: input.customerId ? 'Synthetic Buyer' : 'Walk-in customer', receiptEmail: input.customerId ? 'synthetic@example.test' : null, recordedAt: now, recordedBy: 'Synthetic Receptionist', status: 'Unpaid', total, paid: 0, balance: total, payments: [], basket: { id: 'basket-1', status: 'Awaiting payment', total, lines, recordedAt: now, recordedBy: 'Synthetic Receptionist', returnedBy: null, returnReason: null } }
      state.sales.unshift(sale); return route.fulfill({ json: sale })
    }
    if (path.startsWith('/api/salon/walk-in-sales/')) {
      const sale = state.sales.find(s => path.split('/')[4] === s.id)
      if (!sale) return route.fulfill({ status: 404, json: { title: 'Walk-in sale not found.' } })
      if (path.endsWith('/receipt')) return route.fulfill({ json: { fileName: 'RC-SYNTHETIC.html', html: '<h1>Synthetic receipt</h1>' } })
      if (path.endsWith('/payments')) {
        const input = req.postDataJSON(); sale.paid += input.amount; sale.balance = sale.total - sale.paid; sale.status = sale.balance === 0 ? 'Paid' : 'Partially paid'
        sale.payments.push({ id: 'pay-' + sale.payments.length, kind: 'Payment', amount: input.amount, method: input.method, reversed: false, recordedBy: 'Synthetic Receptionist', recordedAt: now, note: input.note, receiptNumber: 'RC-SYNTHETIC', receiptEmail: sale.receiptEmail, emailStatus: 'Not requested' })
        if (!sale.balance && sale.basket.status !== 'Sold') { sale.basket.status = 'Sold'; state.product.stock -= sale.basket.lines[0].quantity }
      } else if (path.endsWith('/reverse')) {
        const payment = sale.payments.find(p => path.includes(p.id))!; payment.reversed = true; sale.paid -= payment.amount; sale.balance = sale.total - sale.paid; sale.status = sale.paid ? 'Partially paid' : 'Unpaid'
        sale.payments.push({ ...payment, id: 'reversal-' + payment.id, kind: 'Reversal', note: req.postDataJSON().reason })
      } else if (path.endsWith('/email')) sale.payments.find(p => path.includes(p.id))!.emailStatus = 'Queued'
      else if (path.endsWith('/remove')) {
        if (sale.basket.status === 'Sold') state.product.stock += sale.basket.lines[0].quantity
        sale.status = sale.basket.status === 'Sold' ? 'Returned' : 'Cancelled'; sale.basket.status = 'Removed'; sale.balance = 0; sale.basket.returnedBy = 'Synthetic Owner'; sale.basket.returnReason = req.postDataJSON().reason
      }
      return route.fulfill({ json: sale })
    }
    throw new Error(`Unexpected synthetic request ${req.method()} ${path}`)
  })
  return state
}
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function capture(page: Page, name: string) { await fits(page); await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/walk-in-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function basket(page: Page) { await page.getByLabel('Available product').selectOption('product-1'); await page.getByLabel('Product quantity').fill('2'); await page.getByRole('button', { name: 'Add to basket', exact: true }).click() }

for (const width of [320, 390, 768, 1440]) test(`walk-in basket payments receipts and owner return fit ${width}px`, async ({ page }) => {
  const state = await fixture(page, { long: width === 320 }); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/inventory')
  await page.getByRole('link', { name: 'New sale', exact: true }).click(); await page.getByLabel('Existing client (optional)').selectOption('client-1'); await basket(page)
  if ([390, 1440].includes(width)) await capture(page, 'new')
  await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('heading', { name: 'Product checkout.' })).toBeVisible(); expect(state.product.stock).toBe(10)
  await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByText('Partially paid', { exact: true })).toBeVisible(); expect(state.product.stock).toBe(10)
  if ([390, 1440].includes(width)) await capture(page, 'partial')
  await page.getByLabel('Payment method').selectOption('Card'); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Balance settled' })).toBeVisible(); expect(state.product.stock).toBe(8)
  if ([320, 1440].includes(width)) await capture(page, 'paid')
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Download receipt' }).first().click(); expect((await download).suggestedFilename()).toBe('RC-SYNTHETIC.html')
  await page.getByRole('button', { name: 'Email receipt', exact: true }).first().click(); await expect(page.getByRole('button', { name: 'Receipt email queued' })).toBeDisabled()
  for (let n = 0; n < 2; n++) { await page.getByRole('button', { name: 'Correct this record' }).first().click(); await page.getByLabel('Correction reason').fill('Synthetic refund recorded'); await page.getByRole('button', { name: 'Reverse payment record', exact: true }).click(); await expect(page.getByLabel('Correction reason')).toHaveCount(0) }
  expect(state.product.stock).toBe(8); await page.getByRole('button', { name: 'Return products to stock' }).click(); await page.getByLabel('Product removal reason').fill('Synthetic products returned unopened'); await page.getByRole('button', { name: 'Confirm product removal' }).click(); await expect(page.getByRole('heading', { name: 'Sale closed' })).toBeVisible(); expect(state.product.stock).toBe(10)
  if (width === 390) await capture(page, 'returned')
  await page.getByRole('link', { name: 'Back to sales', exact: true }).click(); await expect(page.getByText('WS-SYNTHETIC-1 · Returned')).toBeVisible(); await capture(page, 'history')
  const searchBounds = await page.getByLabel('Search sales').boundingBox(); expect(searchBounds!.width).toBeGreaterThanOrEqual(Math.min(300, width - 80))
  await page.getByLabel('Search sales').fill('missing'); await page.getByRole('button', { name: 'Search', exact: true }).click(); await expect(page.getByRole('heading', { name: 'No matching sales' })).toBeVisible(); await fits(page)
})

test('basket creation retries keep request identity and client changes use a new identity', async ({ page }) => {
  const state = await fixture(page, { failCreate: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/sales/new'); await basket(page)
  await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('alert')).toContainText('Connection interrupted'); await capture(page, 'error')
  await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('heading', { name: 'Product checkout.' })).toBeVisible(); expect(state.requests[0].requestId).toBe(state.requests[1].requestId); await expect(page.getByRole('button', { name: 'Email receipt', exact: true })).toHaveCount(0)
  await page.goto('/app/sales/new'); await basket(page); state.failCreate = true; await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('alert')).toBeVisible(); await page.getByLabel('Existing client (optional)').selectOption('client-1'); await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('heading', { name: 'Product checkout.' })).toBeVisible(); expect(state.requests[2].requestId).not.toBe(state.requests[3].requestId)
})

test('receptionist can cancel neither payments nor baskets and empty sales recover from errors', async ({ page }) => {
  const state = await fixture(page, { role: 'Receptionist', failList: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/sales'); await expect(page.getByRole('alert')).toContainText('Sales are temporarily unavailable'); state.failList = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'No product sales yet' })).toBeVisible(); await capture(page, 'empty')
  await page.getByRole('link', { name: 'New sale', exact: true }).click(); await basket(page); await page.getByRole('button', { name: 'Save sale and open checkout' }).click(); await expect(page.getByRole('button', { name: 'Remove product basket' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Balance settled' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Correct this record' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Return products to stock' })).toHaveCount(0)
})
