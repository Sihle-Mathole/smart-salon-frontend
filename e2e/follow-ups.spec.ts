import { expect, test } from '@playwright/test'

test('follow-up settings persist, booking opt-in is separate and client opt-out is saved', async ({ page, request }) => {
  test.setTimeout(120_000)
  const base = 'http://localhost:5080'
  const login = await request.post(`${base}/api/auth/login`, { data: { email: 'owner@lumiere.example', password: process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026' } })
  expect(login.ok()).toBe(true)
  const session = await login.json(), headers = { Authorization: `Bearer ${session.accessToken}` }
  const originalResponse = await request.get(`${base}/api/salon/follow-ups/settings`, { headers })
  expect(originalResponse.ok()).toBe(true)
  const original = await originalResponse.json()
  expect(original.deliveryMode).toBe('Preview')
  const clients = await (await request.get(`${base}/api/salon/customers`, { headers })).json()
  let client = clients.find((c: { mobile: string }) => c.mobile === '+27820000977')
  if (!client) {
    const created = await request.post(`${base}/api/salon/customers`, { headers, data: { name: 'Feedback QA Client', mobile: '0820000977', email: 'fictional@feedback.example', notes: 'Fictional browser test profile.', consent: true, followUpOptOut: false } })
    expect(created.ok()).toBe(true)
    const { id } = await created.json()
    client = (await (await request.get(`${base}/api/salon/customers`, { headers })).json()).find((c: { id: string }) => c.id === id)
  }
  // Explicit history fixtures exercise labels without triggering messages during a UI check.
  await page.route('**/api/salon/follow-ups/history', route => route.fulfill({ json: [
    { id: 'preview-fixture', reference: 'SS-FEEDBACK-DEMO', dueAt: '2026-11-03T07:00:00Z', state: 'Sent', attempts: 1, deliveryMode: 'Preview' },
    { id: 'retry-fixture', reference: 'SS-RETRY-DEMO', dueAt: '2026-11-03T09:00:00Z', state: 'Scheduled', attempts: 2, deliveryMode: null }
  ] }))
  const capture = async (name: string) => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `.impeccable/review/follow-ups-${name}-${width}.png`, fullPage: true, animations: 'disabled' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
  }
  try {
    await page.goto('/login')
    await page.getByLabel('Email address').fill('owner@lumiere.example')
    await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
    await page.goto('/app/settings')
    const panel = page.getByRole('region', { name: 'Follow-up messages', exact: true })
    const enabled = panel.getByRole('checkbox', { name: /Send one feedback email/ })
    await enabled.uncheck()
    await expect(panel.getByLabel('Hours after completion')).toBeDisabled()
    await enabled.check()
    await panel.getByLabel('Hours after completion').fill('36')
    await panel.getByLabel('Thank-you message').fill('Thank you for spending part of your day with us. We would love to hear how your visit went.')
    await panel.getByLabel('Feedback link (optional)').fill('https://feedback.example/visit')
    await panel.getByRole('button', { name: 'Save follow-ups', exact: true }).click()
    await expect(panel.getByRole('status')).toHaveText('Follow-up settings saved.')
    await page.reload()
    await expect(panel.getByLabel('Hours after completion')).toHaveValue('36')
    await expect(panel.getByText('Saved to preview', { exact: true })).toBeVisible()
    await expect(panel.getByText('Retry scheduled', { exact: true })).toBeVisible()
    await capture('settings')
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
    await page.setViewportSize({ width: 1440, height: 1000 })
    await panel.screenshot({ path: '.impeccable/review/follow-ups-panel-1440.png', animations: 'disabled' })
    await page.setViewportSize({ width: 390, height: 1000 })
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
    // Chromium can paint an offscreen fixed skip link over a tall element crop.
    // It remains unchanged in the full-page captures and visible whenever focused.
    await panel.screenshot({ path: '.impeccable/review/follow-ups-panel-390.png', animations: 'disabled', style: '.skip-link:not(:focus) { visibility: hidden; }' })
    await page.unroute('**/api/salon/follow-ups/history')
    await page.route('**/api/salon/follow-ups/history', route => route.fulfill({ json: [] }))
    await panel.getByRole('button', { name: 'Refresh follow-ups' }).click()
    await expect(panel.getByText('No follow-ups yet.', { exact: false })).toBeVisible()
    await page.route('**/api/salon/follow-ups/settings', route => route.request().method() === 'PUT' ? route.fulfill({ status: 503, json: { title: 'Follow-up settings could not be saved. Try again.' } }) : route.continue())
    await panel.getByLabel('Hours after completion').fill('37')
    await panel.getByRole('button', { name: 'Save follow-ups', exact: true }).click()
    await expect(panel.getByRole('alert')).toContainText('Follow-up settings could not be saved.')

    await page.goto('/app/customers')
    await page.getByRole('textbox', { name: 'Search clients', exact: true }).fill(client.name)
    await page.getByRole('button', { name: `View ${client.name}`, exact: true }).click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('checkbox', { name: /Stop follow-up feedback emails/ }).check()
    await capture('client')
    await modal.getByRole('button', { name: 'Save client', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: '.impeccable/review/follow-ups-client-actions-390.png', fullPage: true, animations: 'disabled' })
    await modal.getByRole('button', { name: 'Save client', exact: true }).click()
    await expect(modal).not.toBeVisible()
    const savedClients = await (await request.get(`${base}/api/salon/customers`, { headers })).json()
    expect(savedClients.find((c: { id: string }) => c.id === client.id).followUpOptOut).toBe(true)

    await page.goto('/s/lumiere-studio')
    await page.getByRole('button', { name: 'Book Wash, cut & style', exact: true }).click()
    const future = new Date(); future.setDate(future.getDate() + 40)
    if (future.getDay() === 0) future.setDate(future.getDate() + 1)
    await page.getByLabel('Appointment date').fill(`${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`)
    await page.getByRole('group', { name: 'Available appointment times' }).getByRole('button').first().click()
    await page.getByRole('button', { name: 'Your details', exact: true }).click()
    await expect(page.getByRole('checkbox', { name: /Email me one thank-you/ })).not.toBeChecked()
    await page.getByLabel('Full name', { exact: true }).fill('Fictional Feedback Guest')
    await page.getByLabel('Mobile number', { exact: true }).fill('0820000976')
    await page.getByRole('checkbox', { name: /I agree that/ }).check()
    await page.getByRole('checkbox', { name: /Email me one thank-you/ }).check()
    await page.getByRole('button', { name: 'Request appointment' }).click()
    await expect(page.getByText('Add an email address to receive your feedback email.')).toBeVisible()
    await page.getByLabel('Email address (optional)').fill('fictional@feedback.example')
    await page.getByLabel('Email address (optional)').blur()
    await capture('booking')
  } finally {
    const restored = await request.put(`${base}/api/salon/follow-ups/settings`, { headers, data: original })
    expect(restored.ok()).toBe(true)
    const restoredClient = await request.put(`${base}/api/salon/customers/${client.id}`, { headers, data: { ...client, consent: true } })
    expect(restoredClient.ok()).toBe(true)
  }
})
