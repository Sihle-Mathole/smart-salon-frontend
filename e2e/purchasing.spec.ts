import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import type { Product } from '../src/lib/inventory'
import type { PurchaseOrder, Supplier } from '../src/lib/purchasing'

const product: Product = { id: 'product-1', name: 'Synthetic moisturising shampoo 250ml', sku: 'SHAMP-MOIST-250', price: 150, cost: 85, stock: 2, lowStockThreshold: 3, lowStock: true, active: true, version: 1 }
const supplier: Supplier = { id: 'supplier-1', name: 'Synthetic Salon Supplies', contactName: 'Synthetic Contact', email: 'supplier@example.test', phone: '011 000 0000', active: true, version: 1, productIds: ['product-1'] }
const now = new Date().toISOString()
async function fixture(page: Page, options: { empty?: boolean; fail?: boolean; long?: boolean; role?: string } = {}) {
  const state = { products: [structuredClone(product)], suppliers: options.empty ? [] as Supplier[] : [structuredClone(supplier)], orders: [] as PurchaseOrder[], fail: options.fail ?? false, requests: [] as { path: string; input: { requestId: string; version: number; deliveryReference: string } }[], failDelivery: false, failReturn: false, failCredit: false }
  const savedReturns = new Set<string>()
  const savedNotes = new Set<string>()
  if (options.long) { state.products[0].name = 'SyntheticProductWithAVeryLongUnbrokenName'.repeat(3); state.suppliers[0].name = 'SyntheticSupplierWithAVeryLongUnbrokenName'.repeat(3) }
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: options.role ?? 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
    if (path === '/api/salon/products') return route.fulfill({ json: state.products })
    if (path === '/api/salon/products/product-1/stock') {
      const entries = state.orders.flatMap(o => o.receipts.flatMap(r => (r.returns ?? []).map(entry => ({
        id: entry.id, kind: 'Supplier return', quantity: -entry.lines[0].quantity, balanceAfter: state.products[0].stock,
        reason: entry.reason, recordedBy: entry.recordedBy, recordedAt: entry.recordedAt, purchaseOrderId: o.id, purchaseReceiptId: r.id,
      }))))
      return route.fulfill({ json: entries })
    }
    if (path === '/api/salon/appointments') return route.fulfill({ json: [] })
    if (path === '/api/salon/suppliers' || path.startsWith('/api/salon/suppliers/')) {
      if (req.method() === 'GET') return route.fulfill({ json: state.suppliers })
      const input = req.postDataJSON(), existing = state.suppliers.find(s => path.endsWith('/' + s.id))
      const s: Supplier = { ...input.supplier, id: existing?.id ?? 'supplier-' + (state.suppliers.length + 1), version: (existing?.version ?? 0) + 1 }
      if (existing) state.suppliers[state.suppliers.indexOf(existing)] = s; else state.suppliers.push(s)
      return route.fulfill({ json: s })
    }
    if (path === '/api/salon/purchase-orders') {
      if (req.method() === 'GET') {
        if (state.fail) return route.fulfill({ status: 503, json: { title: 'Orders temporarily unavailable. Try again.' } })
        const items = state.orders.filter(o => (!url.searchParams.get('status') || o.status === url.searchParams.get('status')) && `${o.supplierName} ${o.reference}`.toLowerCase().includes((url.searchParams.get('search') ?? '').toLowerCase()))
        return route.fulfill({ json: { items, total: items.length, offset: 0 } })
      }
      const input = req.postDataJSON(), s = state.suppliers.find(s => s.id === input.supplierId)!
      const lines = input.lines.map((l: { productId: string; quantity: number; unitCost: number }, i: number) => { const p = state.products.find(p => p.id === l.productId)!; return { ...l, id: 'line-' + i, name: p.name, sku: p.sku, received: 0, total: l.quantity * l.unitCost } })
      const o: PurchaseOrder = { id: 'order-' + (state.orders.length + 1), reference: 'PO-SYNTHETIC-' + (state.orders.length + 1), supplierId: s.id, supplierName: s.name, supplierContact: s.contactName, supplierEmail: s.email, supplierPhone: s.phone, expectedOn: input.expectedOn, notes: input.notes, status: 'Draft', version: 1, total: lines.reduce((n: number, l: { total: number }) => n + l.total, 0), recordedBy: 'Synthetic Owner', recordedAt: now, cancelReason: '', lines, receipts: [], history: [{ kind: 'Draft created', recordedBy: 'Synthetic Owner', recordedAt: now }] }
      state.orders.unshift(o); return route.fulfill({ json: o })
    }
    if (path === '/api/salon/purchase-orders/outstanding-credits') {
      const items = state.orders.flatMap(o => o.receipts.flatMap(receipt => (receipt.returns ?? []).flatMap(entry => {
        if (!entry.credit) return []
        const expectedAmount = entry.credit.expectedAmount
        const creditedAmount = entry.credit.notes.reduce((sum, n) => sum + n.amount, 0)
        return creditedAmount < expectedAmount ? [{
          supplierId: o.supplierId, supplierName: o.supplierName, orderId: o.id, orderReference: o.reference,
          receiptId: receipt.id, deliveryReference: receipt.deliveryReference, returnId: entry.id, returnReason: entry.reason, returnedAt: entry.recordedAt,
          expectedAmount, creditedAmount, outstandingAmount: expectedAmount - creditedAmount,
        }] : []
      })))
      return route.fulfill({ json: { items, hasMore: false } })
    }
    if (path.startsWith('/api/salon/purchase-orders/')) {
      const o = state.orders.find(o => path.split('/')[4] === o.id)!
      if (!o) return route.fulfill({ status: 404, json: { title: 'Purchase order not found.' } })
      if (req.method() === 'GET') return route.fulfill({ json: o })
      const input = req.postDataJSON(); state.requests.push({ path, input })
      if (path.endsWith('/receive')) {
        if (state.failDelivery) { state.failDelivery = false; return route.fulfill({ status: 503, json: { title: 'Delivery interrupted. Retry unchanged details.' } }) }
        if (o.receipts.some(r => r.deliveryReference === input.deliveryReference)) return route.fulfill({ status: 409, json: { title: 'This delivery reference was already received for this order. Check its delivery history.' } })
        for (const l of input.lines) {
          const line = o.lines.find(x => x.id === l.orderLineId)!
          const p = state.products.find(p => p.id === line.productId)!
          line.received += l.quantity
          p.stock += l.quantity
          p.lowStock = p.stock <= p.lowStockThreshold
        }
        o.status = o.lines.every(l => l.received === l.quantity) ? 'Received' : 'Partially received'; o.receipts.unshift({ id: 'receipt-' + o.receipts.length, deliveryReference: input.deliveryReference, notes: input.notes, recordedBy: 'Synthetic Owner', recordedAt: now, lines: input.lines })
        o.history.push({ kind: 'Delivery received', recordedBy: 'Synthetic Owner', recordedAt: now })
      } else if (path.endsWith('/returns')) {
        if (savedReturns.has(input.requestId)) return route.fulfill({ json: o })
        const receipt = o.receipts.find(r => r.id === path.split('/')[6])!
        for (const line of input.lines) {
          const p = state.products.find(p => p.id === o.lines.find(l => l.id === line.orderLineId)!.productId)!
          p.stock -= line.quantity
          p.lowStock = p.stock <= p.lowStockThreshold
        }
        receipt.returns ??= []
        receipt.returns.unshift({ id: 'return-' + receipt.returns.length, reason: input.reason, recordedBy: 'Synthetic Owner', recordedAt: now, lines: input.lines })
        o.history.push({ kind: 'Supplier return', recordedBy: 'Synthetic Owner', recordedAt: now })
        savedReturns.add(input.requestId)
        if (state.failReturn) {
          state.failReturn = false
          o.version++
          return route.fulfill({ status: 503, json: { title: 'Return interrupted. Retry to check its status.' } })
        }
      } else if (path.endsWith('/expected-credit') || path.endsWith('/credit-notes')) {
        const entry = o.receipts.flatMap(r => r.returns ?? []).find(r => r.id === path.split('/')[6])!
        if (path.endsWith('/expected-credit')) {
          entry.credit = { expectedAmount: input.amount, notes: entry.credit?.notes ?? [] }
        } else {
          if (savedNotes.has(input.requestId)) return route.fulfill({ json: o })
          const credit = entry.credit!
          credit.notes.unshift({ id: input.reference, reference: input.reference, amount: input.amount, issuedOn: input.issuedOn, recordedAt: now, recordedBy: 'Synthetic Owner' })
          savedNotes.add(input.requestId)
          if (state.failCredit) {
            state.failCredit = false
            o.version++
            return route.fulfill({ status: 503, json: { title: 'The credit note response was interrupted.' } })
          }
        }
      } else if (path.endsWith('/place')) { o.status = 'Ordered'; o.history.push({ kind: 'Order placed', recordedBy: 'Synthetic Owner', recordedAt: now }) }
      else if (path.endsWith('/cancel')) { o.status = 'Cancelled'; o.cancelReason = input.reason; o.history.push({ kind: 'Order cancelled', recordedBy: 'Synthetic Owner', recordedAt: now }) }
      else if (req.method() === 'PUT') { o.notes = input.notes; o.expectedOn = input.expectedOn; o.lines = input.lines.map((l: { productId: string; quantity: number; unitCost: number }) => ({ ...o.lines.find(x => x.productId === l.productId)!, ...l, total: l.quantity * l.unitCost })); o.total = o.lines.reduce((n, l) => n + l.total, 0) }
      else throw new Error('Unexpected order mutation ' + path)
      o.version++; return route.fulfill({ json: o })
    }
    throw new Error(`Unexpected synthetic request ${req.method()} ${path}`)
  })
  return state
}
async function capture(page: Page, name: string) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy(); await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0, 0) }); await page.screenshot({ path: `.impeccable/review/purchasing-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }
async function draft(page: Page, name: string, qty = '20') {
  await page.goto('/app/purchase-orders/new?supplier=supplier-1'); await page.getByLabel('Product to order').selectOption('product-1'); await page.getByRole('button', { name: 'Add order line' }).click(); await page.getByLabel('Order quantity for ' + name, { exact: true }).fill(qty)
}
for (const width of [320, 390, 768, 1440]) test(`supplier credits follow up and reconcile at ${width}px`, async ({ page }) => {
  const state = await fixture(page, { long: width === 320 })
  await page.setViewportSize({ width, height: 900 })
  const p = state.products[0]
  const s = state.suppliers[0]
  const quantities = [{ orderLineId: 'line-1', quantity: 2 }]
  state.orders.push({
    id: 'credit-order', reference: 'PO-CREDIT-001', supplierId: s.id, supplierName: s.name, supplierContact: '', supplierEmail: null,
    supplierPhone: '', expectedOn: null, notes: '', status: 'Received', version: 3, total: 160, recordedBy: 'Synthetic Owner',
    recordedAt: now, cancelReason: '', history: [],
    lines: [{ id: 'line-1', productId: p.id, name: p.name, sku: p.sku, quantity: 2, received: 2, unitCost: 80, total: 160 }],
    receipts: [{ id: 'credit-delivery', deliveryReference: 'DELIVERY-001', notes: '', recordedBy: 'Synthetic Owner', recordedAt: now,
      lines: quantities, returns: [{ id: 'credit-return', reason: 'Two damaged bottles', recordedBy: 'Synthetic Owner', recordedAt: now, lines: quantities }] }],
  })
  await page.goto('/app/purchase-orders/credit-order')
  await page.getByRole('button', { name: 'Set expected credit' }).click()
  await expect(page.getByLabel('Expected credit (ZAR)')).toBeFocused()
  await page.getByRole('button', { name: 'Close form' }).click()
  await expect(page.getByRole('button', { name: 'Set expected credit' })).toBeFocused()
  await page.getByRole('button', { name: 'Set expected credit' }).click()
  await page.getByLabel('Expected credit (ZAR)').fill('160')
  await capture(page, 'credit-expected')
  await page.getByRole('button', { name: 'Save expected credit' }).click()
  await page.getByRole('button', { name: 'Add credit note' }).click()
  await expect(page.getByLabel('Credit note reference')).toBeFocused()
  await page.getByLabel('Credit note reference').fill('CN-001')
  await page.getByLabel('Credit note amount (ZAR)').fill('120')
  await capture(page, 'credit-note')
  await page.getByRole('button', { name: 'Save credit note' }).click()
  await expect(page.getByText('CN-001', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Back to orders' }).click()
  await page.getByRole('link', { name: 'Supplier credits', exact: true }).click()
  await expect(page.getByRole('heading', { name: s.name })).toBeVisible()
  await expect(page.locator('.purchasing-credit-amounts dd')).toHaveText([/160/, /120/, /40/])
  await capture(page, 'credit-queue')
  await page.getByRole('link', { name: /Open return on PO-CREDIT-001.*Two damaged bottles/ }).click()
  await expect(page.getByRole('heading', { name: 'Supplier return', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Add credit note' }).click()
  await page.getByLabel('Credit note reference').fill('CN-002')
  await page.getByLabel('Credit note amount (ZAR)').fill('40')
  state.failCredit = width === 390
  await page.getByRole('button', { name: 'Save credit note' }).click()
  if (width === 390) {
    await expect(page.getByRole('status')).toContainText('The save response was interrupted')
    await page.getByRole('button', { name: 'Refresh order' }).click()
    await expect(page.getByText('CN-002', { exact: true })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('This note appears in the credit history')
    await capture(page, 'credit-retry')
    await page.getByRole('button', { name: 'Check credit status' }).click()
    await expect(page.getByRole('status')).toHaveText('Credit note recorded.')
    const notes = state.requests.filter(request => request.path.endsWith('/credit-notes'))
    expect(notes.at(-1)?.input.requestId).toBe(notes.at(-2)?.input.requestId)
  }
  await expect(page.getByText('CN-002', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit expected credit' })).toBeFocused()
  await page.getByRole('link', { name: 'Back to orders' }).click()
  await page.getByRole('link', { name: 'Supplier credits', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No outstanding supplier credits' })).toBeVisible()
})
for (const width of [320, 390, 768, 1440]) test(`supplier return is recorded on its delivery at ${width}px`, async ({ page }) => {
  const state = await fixture(page, { long: width === 320 })
  await page.setViewportSize({ width, height: 900 })
  await draft(page, state.products[0].name, '12')
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await page.getByRole('button', { name: 'Mark as ordered' }).click()
  await page.getByLabel('Delivery reference', { exact: true }).fill('DELIVERY-001')
  await page.getByLabel('Receive quantity for ' + state.products[0].name, { exact: true }).fill('12')
  await page.getByRole('button', { name: 'Record delivery and update stock' }).click()
  await expect(page.locator('.checkout-payment-state')).toHaveText('Received')
  if (width === 390) {
    state.products[0].stock = 2
    state.products[0].lowStock = true
  }
  await page.getByRole('button', { name: 'Return items', exact: true }).click()
  const form = page.getByRole('form', { name: 'Return items from this delivery' })
  const quantity = form.getByRole('spinbutton')
  const submit = form.getByRole('button', { name: 'Record supplier return' })
  await expect(quantity).toHaveAttribute('max', width === 390 ? '2' : '12')
  await form.getByLabel('Return reason').fill('Two bottles leaked during delivery.')
  await quantity.fill('13')
  await expect(submit).toBeDisabled()
  await quantity.fill('2')
  await capture(page, 'return-form')
  if (width === 390) {
    state.failReturn = true
    await submit.click()
    await expect(form.getByRole('alert')).toContainText('Return interrupted')
    await expect(quantity).toHaveValue('2')
    await page.getByRole('button', { name: 'Refresh order' }).click()
    await capture(page, 'return-error')
    await form.getByRole('button', { name: 'Check return status' }).click()
  } else {
    await submit.click()
  }
  const delivery = page.getByRole('article', { name: 'DELIVERY-001' })
  await expect(delivery.getByRole('status')).toHaveText('Return recorded and stock updated.')
  await expect(delivery.getByText(/12 received · 2 returned/)).toBeVisible()
  await expect(delivery.getByText('Two bottles leaked during delivery.')).toBeVisible()
  await expect(page.locator('.checkout-payment-state')).toHaveText('Received')
  expect(state.products[0].stock).toBe(width === 390 ? 0 : 12)
  await capture(page, 'returned')
  if (width === 390) {
    const attempts = state.requests.filter(r => r.path.endsWith('/returns'))
    expect(attempts[0].input.requestId).toBe(attempts[1].input.requestId)
    await page.goto('/app/inventory')
    await page.getByRole('button', { name: 'History', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Open supplier delivery' })).toBeVisible()
    await capture(page, 'return-ledger')
    await page.getByRole('link', { name: 'Open supplier delivery' }).click()
    await expect(page.getByRole('heading', { name: 'DELIVERY-001' })).toBeFocused()
  }
})
for (const width of [320, 390, 768, 1440]) test(`orders receive partial and complete deliveries at ${width}px`, async ({ page }) => {
  const state = await fixture(page, { long: width === 320 }); await page.setViewportSize({ width, height: 900 }); await page.goto('/app/inventory')
  await expect(page.getByRole('link', { name: 'Purchase orders', exact: true })).toBeVisible(); await page.getByRole('link', { name: 'Reorder', exact: true }).click(); await expect(page.getByLabel('Order supplier')).toHaveValue('supplier-1'); await expect(page.getByLabel('Order quantity for ' + state.products[0].name, { exact: true })).toHaveValue('2')
  await page.getByLabel('Order quantity for ' + state.products[0].name, { exact: true }).fill('20'); await page.getByLabel('Expected delivery date (optional)').fill('2026-12-01'); await capture(page, 'draft')
  await page.getByRole('button', { name: 'Save draft', exact: true }).click(); await expect(page.getByText('Draft', { exact: true })).toBeVisible(); expect(state.products[0].stock).toBe(2)
  await page.getByRole('button', { name: 'Mark as ordered' }).click(); await expect(page.locator('.checkout-payment-state')).toHaveText('Ordered'); await expect(page.getByRole('link', { name: 'Edit draft' })).toHaveCount(0)
  await page.getByLabel('Delivery reference', { exact: true }).fill('SYNTHETIC-001'); await page.getByLabel('Receive quantity for ' + state.products[0].name, { exact: true }).fill('12'); await page.getByRole('button', { name: 'Record delivery and update stock' }).click(); await expect(page.getByText('Partially received', { exact: true })).toBeVisible(); expect(state.products[0].stock).toBe(14); await capture(page, 'partial')
  await page.getByLabel('Delivery reference', { exact: true }).fill('SYNTHETIC-002'); await page.getByLabel('Receive quantity for ' + state.products[0].name, { exact: true }).fill('8'); await page.getByRole('button', { name: 'Record delivery and update stock' }).click(); await expect(page.locator('.checkout-payment-state')).toHaveText('Received'); expect(state.products[0].stock).toBe(22); await expect(page.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0); await capture(page, 'received')
  await page.getByRole('link', { name: 'Back to orders', exact: true }).click(); await expect(page.getByText('PO-SYNTHETIC-1', { exact: false })).toBeVisible(); await capture(page, 'register'); const bounds = await page.getByLabel('Search orders').boundingBox(); expect(bounds!.width).toBeGreaterThan(Math.min(200, width - 100))
  await page.getByLabel('Order status').selectOption('Draft'); await expect(page.getByRole('heading', { name: 'No matching orders' })).toBeVisible()
})
test('supplier form saves supplied products, edits and archives on a phone', async ({ page }) => {
  const state = await fixture(page, { empty: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/suppliers'); await expect(page.getByRole('heading', { name: 'No suppliers yet' })).toBeVisible(); await capture(page, 'suppliers-empty')
  await page.getByRole('button', { name: 'Add supplier', exact: true }).click(); await page.getByLabel('Supplier name', { exact: true }).fill('Synthetic supplier'); await page.getByLabel('Contact name (optional)').fill('Synthetic buyer'); await page.getByLabel('Supplier email (optional)').fill('supplier@example.test'); await page.getByRole('checkbox', { name: /Synthetic moisturising/ }).check(); await capture(page, 'supplier-form')
  await page.getByRole('button', { name: 'Save supplier', exact: true }).click(); await expect(page.getByRole('status')).toContainText('Supplier saved'); expect(state.suppliers[0].productIds).toEqual(['product-1']); await capture(page, 'suppliers')
  await page.getByRole('button', { name: 'Edit supplier', exact: true }).click(); await page.getByLabel('Supplier status').selectOption('archived'); await page.getByRole('button', { name: 'Save supplier', exact: true }).click(); await expect(page.getByText('Archived · 1 supplied products')).toBeVisible(); await expect(page.getByRole('link', { name: 'Create order' })).toHaveCount(0)
})
test('delivery retry preserves identity, duplicate reference is explained and cancellation retains delivered stock', async ({ page }) => {
  const state = await fixture(page); await page.setViewportSize({ width: 390, height: 900 }); await draft(page, product.name); await page.getByRole('button', { name: 'Save draft', exact: true }).click(); await page.getByRole('button', { name: 'Mark as ordered' }).click()
  state.failDelivery = true; await page.getByLabel('Delivery reference', { exact: true }).fill('SYNTHETIC-001'); await page.getByLabel('Receive quantity for ' + product.name, { exact: true }).fill('12'); await page.getByRole('button', { name: 'Record delivery and update stock' }).click(); await expect(page.getByRole('alert')).toContainText('Delivery interrupted'); await capture(page, 'error'); await page.getByRole('button', { name: 'Record delivery and update stock' }).click(); await expect(page.getByText('Partially received', { exact: true })).toBeVisible()
  const attempts = state.requests.filter(x => x.path.endsWith('/receive')); expect(attempts[0].input.requestId).toBe(attempts[1].input.requestId); expect(attempts[0].input.version).toBe(attempts[1].input.version)
  await page.getByLabel('Delivery reference', { exact: true }).fill('SYNTHETIC-001'); await page.getByLabel('Receive quantity for ' + product.name, { exact: true }).fill('8'); await page.getByRole('button', { name: 'Record delivery and update stock' }).click(); await expect(page.getByRole('alert')).toContainText('already received'); expect(state.products[0].stock).toBe(14)
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click(); await page.getByLabel('Cancellation reason').fill('Synthetic remaining delivery cancelled'); await page.getByRole('button', { name: 'Confirm order cancellation' }).click(); await expect(page.locator('.checkout-payment-state')).toHaveText('Cancelled'); expect(state.products[0].stock).toBe(14); await capture(page, 'cancelled')
})
test('empty orders recover from errors, drafts edit and receptionists have no purchasing access', async ({ page }) => {
  const state = await fixture(page, { fail: true }); await page.setViewportSize({ width: 390, height: 900 }); await page.goto('/app/purchase-orders'); await expect(page.getByRole('alert')).toContainText('temporarily unavailable'); state.fail = false; await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('heading', { name: 'No purchase orders yet' })).toBeVisible(); await capture(page, 'orders-empty')
  await draft(page, product.name); await page.getByRole('button', { name: 'Save draft', exact: true }).click(); await page.getByRole('link', { name: 'Edit draft' }).click(); await page.getByLabel('Order quantity for ' + product.name, { exact: true }).fill('10'); await page.getByRole('button', { name: 'Save draft', exact: true }).click(); await expect(page.getByText('R 850', { exact: true })).toBeVisible()
  await page.unrouteAll({ behavior: 'wait' }); await fixture(page, { role: 'Receptionist' }); await page.reload(); await page.goto('/app/inventory'); await expect(page.getByRole('link', { name: 'Purchase orders', exact: true })).toHaveCount(0); await page.goto('/app/purchase-orders'); await expect(page.getByRole('heading', { name: 'Purchase orders.' })).toHaveCount(0)
})
