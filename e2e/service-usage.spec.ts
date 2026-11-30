import { mkdir } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type { ServiceProductQuantity } from '../src/lib/inventory'

const products = [
  { id: 'colour', name: 'Permanent colour tube', sku: 'COLOUR-60', stock: 6, lowStockThreshold: 3 },
  { id: 'gloves', name: 'Nitrile gloves', sku: 'GLOVE-PAIR', stock: 2, lowStockThreshold: 2 },
].map(product => ({ ...product, price: 100, cost: 50, version: 1, active: true, lowStock: product.stock <= product.lowStockThreshold }))
const service = { id: 'service', name: 'Colour touch-up', description: 'Root colour and finish', categoryId: 'colouring', category: 'Colour', durationMinutes: 60, price: 250, active: true, imageUrl: null }
const visit = {
  id: 'visit', reference: 'SS-SYNTHETIC', customerName: 'Synthetic Client', serviceId: service.id, serviceName: service.name, price: 250,
  staffId: 'staff', staffName: 'Synthetic Stylist', staffColor: '#245849', status: 'Confirmed',
  start: new Date(Date.now() - 3_600_000 * 3).toISOString(), end: new Date(Date.now() - 3_600_000 * 2).toISOString(),
}

async function setup(page: Page) {
  let role = 'Owner', completed = false, checkoutCompleted = false, rejectCheckoutOnce = true
  const state = { defaults: [] as ServiceProductQuantity[], used: [] as ServiceProductQuantity[], checkoutUsed: [] as ServiceProductQuantity[] }
  function stock() {
    return products.map(product => {
      const used = [...state.used, ...state.checkoutUsed].filter(line => line.productId === product.id)
      const stock = product.stock - used.reduce((sum, line) => sum + line.quantity, 0)
      return { ...product, stock, lowStock: stock <= product.lowStockThreshold }
    })
  }
  function suggestions() {
    return state.defaults.map(line => ({ ...stock().find(p => p.id === line.productId)!, ...line }))
  }
  function checkout() {
    return { ...visit, appointmentId: 'checkout-visit', clientName: visit.customerName, appointmentStatus: checkoutCompleted ? 'Completed' : 'Confirmed',
      canComplete: !checkoutCompleted, canPay: checkoutCompleted, serviceProducts: checkoutCompleted ? [] : suggestions(),
      paid: 0, balance: 250, paymentStatus: 'Unpaid', payments: [], retailTotal: 0, total: 250, retail: [], canAddProducts: false }
  }
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    switch (path) {
      case '/api/auth/refresh':
        return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: '2099-01-01', name: role === 'Stylist' ? visit.staffName : 'Synthetic Owner', role, salonName: 'Synthetic Studio', salonSlug: 'synthetic', staffId: role === 'Stylist' ? 'staff' : null } })
      case '/api/salon/services': return route.fulfill({ json: [service] })
      case '/api/salon/categories': return route.fulfill({ json: [{ id: service.categoryId, name: service.category }] })
      case '/api/salon/products': return route.fulfill({ json: stock() })
      case '/api/salon/staff': return route.fulfill({ json: [] })
      case '/api/salon/services/service/products':
        if (request.method() === 'GET') return route.fulfill({ json: suggestions() })
        state.defaults = request.postDataJSON().products
        return route.fulfill({ status: 204 })
      case '/api/salon/appointments':
        return route.fulfill({ json: [{ ...visit, price: role === 'Stylist' ? null : visit.price, status: completed ? 'Completed' : 'Confirmed' }] })
      case '/api/salon/appointments/visit/product-usage':
        return route.fulfill({ json: completed ? [] : suggestions() })
      case '/api/salon/appointments/visit/status':
        state.used = request.postDataJSON().productUsage
        completed = true
        return route.fulfill({ status: 204 })
      case '/api/salon/appointments/checkout-visit/checkout':
        return route.fulfill({ json: checkout() })
      case '/api/salon/appointments/checkout-visit/checkout/complete':
        if (rejectCheckoutOnce) {
          rejectCheckoutOnce = false
          return route.fulfill({ status: 409, json: { title: 'Stock changed. Review the quantities used.' } })
        }
        state.checkoutUsed = request.postDataJSON().productUsage
        checkoutCompleted = true
        return route.fulfill({ json: checkout() })
      case '/api/salon/products/colour/stock':
        return route.fulfill({ json: [{ id: 'movement', kind: 'Service usage', quantity: -3, balanceAfter: 1, reason: `${service.name} on appointment ${visit.reference}`, recordedBy: 'Synthetic Owner', recordedAt: visit.end, appointmentId: 'checkout-visit' }] })
      default: throw new Error(`Unexpected service usage request ${path}`)
    }
  })
  return { state, signInAs: (newRole: string) => { role = newRole } }
}

async function capture(page: Page, name: string, width: number) {
  await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0, 0); document.querySelector('.dialog-body')?.scrollTo(0, 0) })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await mkdir('.impeccable/review', { recursive: true })
  await page.screenshot({ path: `.impeccable/review/service-usage-${name}-${width}.png`, fullPage: true, animations: 'disabled' })
}

for (const width of [320, 390, 768, 1440]) {
  test(`service settings and appointment usage work at ${width}px`, async ({ page }) => {
    const { state, signInAs } = await setup(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/app/services')
    await page.getByRole('button', { name: 'Edit Colour touch-up' }).click()
    await page.getByLabel('Description', { exact: true }).fill('Unsaved service description')
    await page.getByRole('button', { name: 'Products used', exact: true }).click()
    for (const product of products) {
      await page.getByLabel('Product from inventory').selectOption(product.id)
      await page.getByRole('button', { name: 'Add product' }).click()
    }
    await page.getByLabel('Suggested units for Permanent colour tube').fill('2')
    await capture(page, 'settings', width)
    await page.getByRole('button', { name: 'Save service products' }).click()
    await expect(page.getByText('Service products saved.')).toBeVisible()
    expect(state.defaults).toEqual([{ productId: 'colour', quantity: 2 }, { productId: 'gloves', quantity: 1 }])
    await page.getByRole('button', { name: 'Back to service details' }).click()
    await expect(page.getByLabel('Description', { exact: true })).toHaveValue('Unsaved service description')

    signInAs('Stylist')
    await page.goto('/app/appointments')
    await page.getByRole('button', { name: /Manage Synthetic Client/ }).click()
    await expect(page.getByLabel('Units used for Permanent colour tube')).toHaveValue('2')
    await page.getByLabel('Units used for Nitrile gloves').fill('0')
    await capture(page, 'diary', width)
    await page.getByRole('button', { name: 'Complete appointment' }).click()
    await expect(page.getByText('The diary has been updated.')).toBeVisible()
    expect(state.used).toEqual([{ productId: 'colour', quantity: 2 }, { productId: 'gloves', quantity: 0 }])

    signInAs('Owner')
    await page.goto('/app/appointments/checkout-visit/checkout')
    await expect(page.getByLabel('Units used for Nitrile gloves')).toHaveValue('1')
    await page.getByLabel('Units used for Permanent colour tube').fill('3')
    await capture(page, 'checkout', width)
    await page.getByRole('button', { name: 'Complete appointment' }).click()
    const error = page.getByRole('region', { name: 'Record payment' }).getByRole('alert')
    await expect(error).toContainText('Stock changed.')
    await expect(page.getByLabel('Units used for Permanent colour tube')).toHaveValue('3')
    if (width === 390) await capture(page, 'checkout-conflict', width)
    await page.getByRole('button', { name: 'Complete appointment' }).click()
    await expect(page.getByText('Appointment completed. You can now record payment.')).toBeVisible()
    expect(state.checkoutUsed).toEqual([{ productId: 'colour', quantity: 3 }, { productId: 'gloves', quantity: 1 }])
    await page.goto('/app/inventory')
    await page.getByRole('row', { name: /Permanent colour tube/ }).getByRole('button', { name: 'History', exact: true }).click()
    await expect(page.getByText(`Colour touch-up on appointment ${visit.reference}`)).toBeVisible()
    if (width === 390) await capture(page, 'history', width)
    await page.getByRole('link', { name: 'Open appointment checkout' }).click()
    await expect(page.getByRole('heading', { name: 'Record a payment' })).toBeVisible()
  })
}
