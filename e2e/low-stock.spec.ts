import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const products = [
  // Five units due on the linked order and four on an older order.
  { id: 'p1', name: 'Moisturising Shampoo 250 ml', sku: 'SHAMP-250', stock: 0, threshold: 3, onOrder: 9, order: { id: 'po1', reference: 'PO-2A09DF6122EC7831', status: 'Partially received' }, hasSupplier: true },
  { id: 'p2', name: 'Heat Protectant Spray', sku: 'HEAT-150', stock: 2, threshold: 3, onOrder: 0, order: null, hasSupplier: true },
  { id: 'p3', name: 'Nourishing Hair Oil', sku: 'OIL-100', stock: 3, threshold: 3, onOrder: 0, order: null, hasSupplier: false },
  { id: 'p4', name: 'Curl Defining Cream', sku: 'CURL-200', stock: 3, threshold: 4, onOrder: 0, order: { id: 'po2', reference: 'PO-B09547D71B3298AA', status: 'Draft' }, hasSupplier: true },
]

async function setup(page: Page) {
  let stocked = false, failing = false, paginate = false
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    switch (url.pathname) {
      case '/api/auth/refresh':
        return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2099-01-01', name: 'Lerato Molefe', role: 'Owner', salonName: 'Lumière Studio', salonSlug: 'lumiere-demo', staffId: null } })
      case '/api/salon/dashboard':
        return route.fulfill({ json: { revenue: 550, completedVisits: 1, totalBookings: 7, todayBookings: 7, pendingToday: 1, customerCount: 23, trends: [{ date: '2026-11-15', revenue: 200, visits: 1 }, { date: '2026-11-16', revenue: 350, visits: 1 }], popularServices: [{ id: 'service', name: 'Silk press', visits: 1, revenue: 550 }], statuses: [], staffPerformance: [] } })
      case '/api/salon/appointments':
      case '/api/salon/staff':
        return route.fulfill({ json: [] })
      case '/api/salon/products/low-stock': {
        if (failing) return route.fulfill({ status: 500, json: { title: 'Stock balances could not be loaded.' } })
        const laterPage = url.searchParams.get('offset') === '5'
        return route.fulfill({ json: { items: stocked ? [] : laterPage ? [products[2]] : products, hasMore: paginate && !laterPage && !stocked } })
      }
      case '/api/salon/products':
        return route.fulfill({ json: products.map(p => ({ ...p, price: 150, cost: 85, active: true, version: 1, lowStockThreshold: p.threshold, lowStock: true })) })
      case '/api/salon/suppliers':
        return route.fulfill({ json: [{ id: 'supplier', name: 'Salon supplier', active: true, productIds: ['p2'] }] })
      case '/api/salon/purchase-orders/po1':
        return route.fulfill({ json: { id: 'po1', reference: products[0].order!.reference, supplierName: 'Salon supplier', status: 'Partially received', recordedBy: 'Lerato Molefe', recordedAt: '2026-11-16T08:00:00Z', total: 900, lines: [], receipts: [], history: [] } })
      default:
        throw new Error('Unexpected synthetic request ' + url.pathname)
    }
  })
  return { restock: () => { stocked = true }, setFailure: (value: boolean) => { failing = value }, paginate: () => { paginate = true } }
}

for (const width of [320, 390, 768, 1440]) {
  test(`owner can review and reorder stock at ${width}px`, async ({ page }) => {
    await setup(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/app')
    const panel = page.getByRole('region', { name: 'Needs reorder' })
    const openOrder = panel.getByRole('link', { name: 'Open order for Moisturising Shampoo 250 ml' })
    await expect(openOrder).toHaveAttribute('href', '/app/purchase-orders/po1')
    await expect(panel.getByRole('link', { name: 'Manage suppliers for Nourishing Hair Oil' })).toHaveAttribute('href', '/app/suppliers')
    await expect(panel.getByRole('link', { name: 'Open draft for Curl Defining Cream' })).toHaveAttribute('href', '/app/purchase-orders/po2')
    await expect(panel.locator('td[data-label="Actions"]').getByText(products[0].order!.reference)).toBeVisible()
    expect(await panel.locator('.table-scroll').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await mkdir('.impeccable/review', { recursive: true })
    await page.screenshot({ path: `.impeccable/review/low-stock-${width}.png`, fullPage: true, animations: 'disabled' })

    await panel.getByRole('link', { name: 'Draft purchase order for Heat Protectant Spray' }).click()
    await expect(page).toHaveURL(/\/purchase-orders\/new\?product=p2$/)
    await expect(page.getByRole('heading', { name: 'New purchase order.' })).toBeVisible()
    await expect(page.getByLabel('Order supplier', { exact: true })).toHaveValue('supplier')
    await expect(page.getByText('Heat Protectant Spray', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Order quantity for Heat Protectant Spray')).toHaveValue('2')
  })
}

test('stock panel retries errors, pages through stock and clears when replenished', async ({ page }) => {
  const state = await setup(page)
  state.setFailure(true)
  state.paginate()
  await page.goto('/app')
  const panel = page.getByRole('region', { name: 'Needs reorder' })
  await expect(panel.getByRole('alert')).toContainText('Stock balances could not be loaded')
  state.setFailure(false)
  await panel.getByRole('button', { name: 'Try again' }).click()
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByText('Page 2')).toBeVisible()
  await expect(panel.getByText('Moisturising Shampoo 250 ml')).toHaveCount(0)
  await expect(panel.getByText('Nourishing Hair Oil')).toBeVisible()
  await panel.getByRole('button', { name: 'Previous' }).click()
  await panel.getByRole('link', { name: 'Open order for Moisturising Shampoo 250 ml' }).click()
  await expect(page).toHaveURL(/\/purchase-orders\/po1$/)

  state.restock()
  await page.goto('/app')
  await expect(panel.getByText('No products are at or below their reorder threshold.')).toBeVisible()
})
