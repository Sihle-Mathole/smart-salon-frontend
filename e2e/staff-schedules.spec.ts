import { expect, test } from '@playwright/test'

test('owners configure staff daily schedules at desktop and phone sizes', async ({ page, request }) => {
  const login = await request.post('http://localhost:5080/api/auth/login', { data: { email: 'owner@lumiere.example', password: process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026' } })
  expect(login.ok()).toBe(true)
  const session = await login.json(), headers = { Authorization: `Bearer ${session.accessToken}` }
  const originalResponse = await request.get('http://localhost:5080/api/salon/staff-schedules/settings', { headers })
  expect(originalResponse.ok()).toBe(true)
  const original = await originalResponse.json()
  expect(original.deliveryMode).toBe('Preview')
  // Representative history fixtures exercise the table without triggering staff emails.
  await page.route('**/api/salon/staff-schedules/history', route => route.fulfill({ json: [
    { id: 'sent-fixture', staffName: 'Fictional stylist', date: '2026-11-02', state: 'Sent', attempts: 1, deliveryMode: 'Preview' },
    { id: 'retry-fixture', staffName: 'Another stylist', date: '2026-11-02', state: 'Scheduled', attempts: 2, deliveryMode: null }
  ] }))
  try {
    await page.goto('/login')
    await page.getByLabel('Email address').fill('owner@lumiere.example')
    await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
    await page.goto('/app/settings')
    const panel = page.getByRole('region', { name: 'Staff daily schedules', exact: true })
    const enabled = panel.getByRole('checkbox', { name: 'Email stylists their daily schedule on their working days.' })
    await enabled.uncheck()
    await expect(panel.getByLabel('Daily send time')).toBeDisabled()
    await enabled.check()
    await panel.getByLabel('Daily send time').fill('09:15')
    await panel.getByRole('button', { name: 'Save daily schedules' }).click()
    await expect(panel.getByRole('status')).toHaveText('Daily schedule settings saved.')
    await page.reload()
    await expect(panel.getByLabel('Daily send time')).toHaveValue('09:15')
    await expect(panel.getByText('Saved to preview', { exact: true })).toBeVisible()
    await expect(panel.getByText('Retry scheduled', { exact: true })).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Manage stylist accounts' })).toHaveAttribute('href', '/app/staff')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `.impeccable/review/staff-schedules-${width === 1440 ? 'desktop' : 'mobile'}.png`, fullPage: true, animations: 'disabled' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await page.unroute('**/api/salon/staff-schedules/history')
    await page.route('**/api/salon/staff-schedules/history', route => route.fulfill({ json: [] }))
    await panel.getByRole('button', { name: 'Refresh schedules' }).click()
    await expect(panel.getByText('No daily schedules yet.', { exact: false })).toBeVisible()
  } finally {
    await request.put('http://localhost:5080/api/salon/staff-schedules/settings', { headers, data: original })
  }
})
