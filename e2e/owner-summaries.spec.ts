import { expect, test } from '@playwright/test'

test('owner summaries have persistent settings, clear delivery states and phone layout', async ({ page, request }) => {
  const login = await request.post('http://localhost:5080/api/auth/login', { data: { email: 'owner@lumiere.example', password: process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026' } })
  expect(login.ok()).toBe(true)
  const session = await login.json(), headers = { Authorization: `Bearer ${session.accessToken}` }
  const originalResponse = await request.get('http://localhost:5080/api/salon/owner-summaries/settings', { headers })
  expect(originalResponse.ok()).toBe(true)
  const original = await originalResponse.json()
  expect(original.deliveryMode).toBe('Preview')
  // Explicit history fixtures verify the table without sending financial email during a UI test.
  await page.route('**/api/salon/owner-summaries/history', route => route.fulfill({ json: [
    { id: 'preview-fixture', ownerName: 'Fictional owner', date: '2026-11-02', state: 'Sent', attempts: 1, deliveryMode: 'Preview' },
    { id: 'retry-fixture', ownerName: 'Fictional owner', date: '2026-11-01', state: 'Scheduled', attempts: 2, deliveryMode: null }
  ] }))
  try {
    await page.goto('/login')
    await page.getByLabel('Email address').fill('owner@lumiere.example')
    await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
    await page.goto('/app/settings')
    const panel = page.getByRole('region', { name: 'Owner daily summary', exact: true })
    const enabled = panel.getByRole('checkbox', { name: 'Email active, verified owners a daily salon summary.' })
    await enabled.uncheck()
    await expect(panel.getByLabel('Summary send time')).toBeDisabled()
    await enabled.check()
    await panel.getByLabel('Summary send time').fill('20:30')
    await panel.getByRole('button', { name: 'Save owner summaries' }).click()
    await expect(panel.getByRole('status')).toHaveText('Owner summary settings saved.')
    await page.reload()
    await expect(panel.getByLabel('Summary send time')).toHaveValue('20:30')
    await expect(panel.getByText('Saved to preview', { exact: true })).toBeVisible()
    await expect(panel.getByText('Retry scheduled', { exact: true })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'View business reports' })).toHaveAttribute('href', '/app/reports')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `.impeccable/review/owner-summaries-${width === 1440 ? 'desktop' : 'mobile'}.png`, fullPage: true, animations: 'disabled' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await page.unroute('**/api/salon/owner-summaries/history')
    await page.route('**/api/salon/owner-summaries/history', route => route.fulfill({ json: [] }))
    await panel.getByRole('button', { name: 'Refresh summaries' }).click()
    await expect(panel.getByText('No owner summaries yet.', { exact: false })).toBeVisible()
    await page.route('**/api/salon/owner-summaries/settings', route => route.request().method() === 'PUT' ? route.fulfill({ status: 503, json: { title: 'Summary settings could not be saved. Try again.' } }) : route.continue())
    await panel.getByLabel('Summary send time').fill('21:00')
    await panel.getByRole('button', { name: 'Save owner summaries' }).click()
    await expect(panel.getByRole('alert')).toContainText('Summary settings could not be saved.')
  } finally {
    await request.put('http://localhost:5080/api/salon/owner-summaries/settings', { headers, data: original })
  }
})
