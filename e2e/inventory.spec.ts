import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import type { Product, RetailSale } from '../src/lib/inventory'

const product: Product = { id: 'product-1', name: 'Fictional nourishing shampoo', sku: 'SHAMPOO-250', price: 80, cost: 35, stock: 5, lowStockThreshold: 2, lowStock: false, active: true, version: 2 }
async function fixture(page: Page, options: { role?: string; empty?: boolean; failRead?: boolean; failStock?: boolean; long?: boolean } = {}) {
  const state = { products: options.empty ? [] as Product[] : [structuredClone(product)], history: [{ id: 'movement-1', kind: 'Delivery', quantity: 5, balanceAfter: 5, reason: 'Synthetic delivery', recordedBy: 'Synthetic Owner', recordedAt: new Date().toISOString() }], failRead: options.failRead ?? false, failStock: options.failStock ?? false, requests: [] as string[], bill: { appointmentId: 'visit-1', reference: 'SS-SYNTHETIC', clientName: 'Fictional Retail Client', serviceName: 'Wash and style', staffName: 'Synthetic Stylist', start: new Date(Date.now() - 3 * 3600000).toISOString(), end: new Date(Date.now() - 2 * 3600000).toISOString(), appointmentStatus: 'Completed', price: 250, paid: 0, balance: 250, paymentStatus: 'Unpaid', canComplete: false, canPay: true, payments: [] as Record<string, unknown>[], retailTotal: 0, total: 250, retail: [] as RetailSale[], canAddProducts: true } }
  if (options.long) { state.products[0].name = 'LongProductWithoutSpaces'.repeat(5); state.products[0].sku = 'LONG-SKU-'.repeat(7) }
  await page.route('**/api/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Fictional Studio', salonSlug: 'fictional-studio', staffId: null } })
    if (path === '/api/salon/products') {
      if (state.failRead) return route.fulfill({ status: 503, json: { title: 'Inventory unavailable. Try again.' } })
      if (req.method() === 'POST') { const input = req.postDataJSON(); state.products.push({ ...input.product, id: 'product-new', stock: 0, lowStock: true, version: 1 }); return route.fulfill({ json: state.products.at(-1) }) }
      return route.fulfill({ json: state.products.map(p => ({ ...p, cost: options.role === 'Receptionist' ? null : p.cost })) })
    }
    if (path === '/api/salon/products/product-1' && req.method() === 'PUT') { Object.assign(state.products[0], req.postDataJSON().product, { version: state.products[0].version + 1 }); return route.fulfill({ json: state.products[0] }) }
    if (path.endsWith('/stock')) {
      if (req.method() === 'GET') return route.fulfill({ json: state.history })
      const input = req.postDataJSON(); state.requests.push(input.requestId)
      if (state.failStock) { state.failStock = false; return route.fulfill({ status: 503, json: { title: 'Stock connection lost. Retry unchanged or close and refresh.' } }) }
      const p = state.products[0]; p.stock += input.quantity; p.lowStock = p.stock <= p.lowStockThreshold; p.version++
      state.history.unshift({ id: 'movement-2', kind: input.kind, quantity: input.quantity, balanceAfter: p.stock, reason: input.reason, recordedBy: 'Synthetic Owner', recordedAt: new Date().toISOString() }); return route.fulfill({ json: p })
    }
    const b = state.bill
    if (path === '/api/salon/appointments/visit-1/checkout') return route.fulfill({ json: b })
    if (path.endsWith('/checkout/retail')) {
      const input = req.postDataJSON(); b.retail = [{ id: 'sale-1', status: 'Awaiting payment', total: 0, lines: input.lines.map((l: { productId: string; quantity: number }) => { const p = state.products.find(p => p.id === l.productId)!; return { name: p.name, sku: p.sku, quantity: l.quantity, unitPrice: p.price, total: p.price * l.quantity } }), recordedBy: 'Synthetic Receptionist', recordedAt: new Date().toISOString(), returnedBy: null, returnReason: null }]; b.retailTotal = b.retail[0].lines.reduce((s, l) => s + l.total, 0); b.retail[0].total = b.retailTotal; b.total = 250 + b.retailTotal; b.balance = b.total; b.canAddProducts = false; return route.fulfill({ json: b })
    }
    if (path.endsWith('/payments')) {
      const input = req.postDataJSON(); b.paid += input.amount; b.balance = b.total - b.paid; b.paymentStatus = b.balance === 0 ? 'Paid' : 'Partially paid'; b.canPay = b.balance > 0; b.canAddProducts = false
      b.payments.push({ id: 'payment-' + b.payments.length, kind: 'Payment', amount: input.amount, method: input.method, recordedBy: 'Synthetic Receptionist', note: input.note, recordedAt: new Date().toISOString(), receiptNumber: 'RC-SYNTHETIC', reversed: false, receiptEmail: null, emailStatus: 'Not requested' })
      if (!b.balance && b.retail[0]) { b.retail[0].status = 'Sold'; state.products[0].stock -= b.retail[0].lines[0].quantity }
      return route.fulfill({ json: b })
    }
    if (path.endsWith('/reverse')) { const p = b.payments.find(x => path.includes(String(x.id)))!; p.reversed = true; b.paid -= Number(p.amount); b.balance = b.total - b.paid; b.canPay = true; b.paymentStatus = b.paid ? 'Partially paid' : 'Unpaid'; return route.fulfill({ json: b }) }
    if (path.endsWith('/remove')) { b.retail[0].status = 'Removed'; b.retail[0].returnedBy = 'Synthetic Owner'; b.retail[0].returnReason = req.postDataJSON().reason; b.retailTotal = 0; b.total = 250; b.balance = 250; state.products[0].stock += b.retail[0].lines[0].quantity; return route.fulfill({ json: b }) }
    if (path === '/api/salon/appointments') return route.fulfill({ json: [] })
    throw new Error(`Unexpected inventory request ${req.method()} ${path}`)
  })
  return state
}
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function capture(page: Page, name: string) { const width = page.viewportSize()!.width; if (width === 320 && ['basket', 'returned'].includes(name) || width === 768 && ['sold', 'returned'].includes(name)) return; await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/inventory-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }

test('owner register filters long content and shows low stock across phone tablet and desktop', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page, { long: width === 320 }); state.products[0].stock = 2; state.products[0].lowStock = true
    await page.setViewportSize({ width, height: 900 }); await page.goto('/app/inventory'); await expect(page.getByRole('heading', { name: 'Inventory.', exact: true })).toBeVisible(); await fits(page); await capture(page, 'register')
    await page.getByRole('button', { name: 'View low stock' }).click(); await expect(page.getByLabel('Show products')).toHaveValue('low')
    await page.getByLabel('Search by product name or SKU').fill('missing'); await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible(); await fits(page)
  }
})
test('owner creates and edits products with a labelled keyboard accessible form', async ({ page }) => {
  const state = await fixture(page); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/inventory')
  await page.getByRole('button', { name: 'Add product', exact: true }).click(); const dialog = page.getByRole('dialog', { name: 'Add product', exact: true }); await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused(); await page.keyboard.press('Tab'); await expect(dialog.getByLabel('Product name')).toBeFocused()
  await dialog.getByLabel('Product name').fill('Fictional conditioner'); await dialog.getByLabel('SKU', { exact: true }).fill('COND-250'); await dialog.getByLabel('Selling price (ZAR)').fill('95'); await dialog.getByLabel('Cost (ZAR)').fill('45'); await capture(page, 'create'); await fits(page)
  await dialog.getByRole('button', { name: 'Create product' }).click(); await expect(page.getByRole('status').filter({ hasText: 'Inventory updated' })).toBeVisible(); expect(state.products).toHaveLength(2)
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click(); const edit = page.getByRole('dialog', { name: 'Edit product' }); await edit.getByLabel('Availability').selectOption('archived'); await edit.getByRole('button', { name: 'Save product' }).click(); await expect(page.getByText('Fictional nourishing shampoo', { exact: true })).toHaveCount(0)
  await page.getByLabel('Show products').selectOption('archived'); await expect(page.getByText('Fictional nourishing shampoo', { exact: true })).toBeVisible()
})
test('stock retries retain request IDs and record a visible immutable history', async ({ page }) => {
  const state = await fixture(page, { failStock: true }); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/inventory'); await page.getByRole('button', { name: 'Record stock' }).click()
  const dialog = page.getByRole('dialog', { name: 'Record stock movement' }); await dialog.getByLabel('Movement type').selectOption('Usage'); await dialog.getByLabel('Quantity', { exact: true }).fill('3'); await dialog.getByLabel('Stock reason').fill('Used during treatments'); await dialog.getByRole('button', { name: 'Record movement' }).click(); await expect(dialog.getByRole('alert')).toContainText('Stock connection lost'); await capture(page, 'stock-error')
  await dialog.getByRole('button', { name: 'Record movement' }).click(); await expect(dialog).toHaveCount(0); expect(state.requests[0]).toBe(state.requests[1]); expect(state.products[0].stock).toBe(2)
  await page.getByRole('button', { name: 'History', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Stock history', exact: true })).toBeVisible(); await expect(page.getByText('Used during treatments')).toBeVisible(); await capture(page, 'history'); await fits(page)
})
test('empty and failed inventory reads recover and receptionists have no owner controls', async ({ page }) => {
  const state = await fixture(page, { failRead: true, empty: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/inventory'); await expect(page.getByRole('alert')).toContainText('Inventory unavailable'); state.failRead = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'Your product register starts here' })).toBeVisible(); await capture(page, 'empty')
  await page.unrouteAll(); await fixture(page, { role: 'Receptionist' }); await page.goto('/app/inventory'); await expect(page.getByRole('heading', { name: 'Inventory.', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Add product', exact: true })).toHaveCount(0); await expect(page.getByRole('columnheader', { name: 'Cost', exact: true })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Record stock' })).toHaveCount(0); await fits(page)
  await page.unrouteAll(); await fixture(page, { role: 'Stylist' }); await page.goto('/app/inventory'); await expect(page.getByRole('heading', { name: 'This page is for salon owners' })).toBeVisible()
})
test('checkout adds a basket, settles stock and lets an owner return after corrections', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); const state = await fixture(page); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/appointments/visit-1/checkout')
    await page.getByLabel('Available product').selectOption('product-1'); await page.getByLabel('Product quantity').fill('2'); await page.getByRole('button', { name: 'Add to basket', exact: true }).click(); await expect(page.getByRole('button', { name: 'Record payment', exact: true })).toBeDisabled(); await capture(page, 'basket'); await fits(page)
    await page.getByRole('button', { name: 'Add products to bill', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Awaiting full payment' })).toBeVisible(); await expect(page.getByLabel('Amount received (ZAR)')).toHaveValue('410.00'); expect(state.products[0].stock).toBe(5)
    await page.getByLabel('Amount received (ZAR)').fill('100'); await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByText('Partially paid', { exact: true })).toBeVisible(); expect(state.products[0].stock).toBe(5)
    await page.getByRole('button', { name: 'Record payment', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Products sold' })).toBeVisible(); expect(state.products[0].stock).toBe(3); await capture(page, 'sold'); await fits(page)
    for (let n = 0; n < 2; n++) { await page.getByRole('button', { name: 'Correct this record' }).first().click(); await page.getByLabel('Correction reason').fill('Refund recorded'); await page.getByRole('button', { name: 'Reverse payment record', exact: true }).click(); await expect(page.getByLabel('Correction reason')).toHaveCount(0) }
    await page.getByRole('button', { name: 'Return products to stock' }).click(); await page.getByLabel('Product removal reason').fill('Client returned unopened products'); await page.getByRole('button', { name: 'Confirm product removal' }).click(); await expect(page.getByRole('heading', { name: 'Removed products' })).toBeVisible(); await expect(page.getByLabel('Product removal reason')).toHaveCount(0); expect(state.products[0].stock).toBe(5); await capture(page, 'returned'); await fits(page)
  }
})
