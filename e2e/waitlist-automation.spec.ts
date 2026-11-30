import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

test('owner can enable automatic offers, recover a save failure and pause with clear consequences', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll()
    let settings = { enabled: true, offerMinutes: 60, automationEnabled: false }
    let fail = true
    await page.route('**/api/**', async route => {
      const request = route.request(), path = new URL(request.url()).pathname
      if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Owner', role: 'Owner', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
      if (path === '/api/salon/waitlist/settings') {
        if (request.method() === 'PUT') {
          if (fail) { fail = false; return route.fulfill({ status: 503, json: { title: 'Unable to save. Try again.' } }) }
          settings = request.postDataJSON(); return route.fulfill({ status: 204 })
        }
        return route.fulfill({ json: settings })
      }
      if (path === '/api/salon/waitlist') return route.fulfill({ json: [] })
      throw new Error(`Unexpected request: ${path}`)
    })
    await page.setViewportSize({ width, height: 900 }); await page.goto('/app/waitlist')
    await page.getByText('Waitlist settings', { exact: true }).click()
    const automatic = page.getByRole('checkbox', { name: 'Automatically offer cancelled and rescheduled times' })
    await expect(automatic).not.toBeChecked(); await automatic.check()
    await page.getByRole('button', { name: 'Save changes' }).click(); await expect(page.getByRole('alert')).toContainText('Unable to save')
    await expect(automatic).toBeChecked(); await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('settings saved'); expect(settings.automationEnabled).toBe(true)
    await expect(automatic).toBeChecked()
    await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `.impeccable/review/waitlist-automation-enabled-${width}.png`, fullPage: true, animations: 'disabled' })
    await automatic.uncheck(); await expect(page.getByText('Saving will withdraw open automatic offers', { exact: false })).toBeVisible()
    await expect(page.getByText('Waitlist settings saved.', { exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
    await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/waitlist-automation-pause-${width}.png`, fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: 'Save changes' }).click(); await expect(automatic).not.toBeChecked(); expect(settings.automationEnabled).toBe(false)
    await expect(page.getByRole('status')).toContainText('settings saved')
    await page.getByRole('checkbox', { name: 'Enable waitlist requests and email offers' }).uncheck(); await expect(automatic).toBeDisabled()
  }
})

test('receptionist can identify an automatic offer and understand withdrawal', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.unrouteAll()
    const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(8, 0, 0, 0)
    const date = start.toISOString().slice(0, 10)
    await page.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Receptionist', role: 'Receptionist', salonName: 'Synthetic Studio', salonSlug: 'synthetic-studio', staffId: null } })
      if (path === '/api/salon/waitlist/settings') return route.fulfill({ json: { enabled: true, offerMinutes: 60, automationEnabled: true } })
      if (path === '/api/salon/waitlist') return route.fulfill({ json: [{ id: 'request-1', name: 'Fictional Waiting Client', mobile: '+27820000001', email: 'synthetic@example.test', serviceId: 'service-1', serviceName: 'Wash and style', preferredStaffId: null, preferredStaffName: null, from: date, to: date, earliest: '09:00:00', latest: '18:00:00', state: 'Offered', offer: { id: 'offer-1', staffName: 'Synthetic stylist', start: start.toISOString(), end: new Date(start.getTime() + 3600000).toISOString(), price: 250, expiresAt: new Date(Date.now() + 3600000).toISOString(), state: 'Pending', delivery: 'SMTP accepted', automatic: true } }] })
      if (path.endsWith('/availability')) return route.fulfill({ json: [] })
      throw new Error(`Unexpected request: ${path}`)
    })
    await page.setViewportSize({ width, height: 900 }); await page.goto('/app/waitlist')
    await expect(page.getByText('Automatic offer · SMTP accepted')).toBeVisible()
    await expect(page.getByText('Waitlist settings', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Review request for Fictional Waiting Client' }).click()
    await expect(page.getByRole('heading', { name: 'Automatic offer', exact: true })).toBeVisible()
    await expect(page.getByText('Withdrawing or replacing it stops that sequence.', { exact: false })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'No matching times' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy()
    await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/waitlist-automation-offer-${width}.png`, fullPage: true, animations: 'disabled' })
  }
})
