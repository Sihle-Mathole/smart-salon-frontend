import { expect, test } from '@playwright/test'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

test('appointment emails can be configured and new bookings reach local preview', async ({ page, request }) => {
  test.setTimeout(90_000)
  const login = await request.post('http://localhost:5080/api/auth/login', { data: { email: 'owner@lumiere.example', password: process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026' } })
  expect(login.ok()).toBe(true)
  const session = await login.json(), headers = { Authorization: `Bearer ${session.accessToken}` }
  const original = await (await request.get('http://localhost:5080/api/salon/notifications/settings', { headers })).json()
  // Never run a browser delivery test against a live SMTP configuration.
  expect(original.deliveryMode).toBe('Preview')
  let appointmentId: string | undefined
  try {
    await page.goto('/login')
    await page.getByLabel('Email address').fill('owner@lumiere.example')
    await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
    await page.goto('/app/settings')
    const panel = page.getByRole('region', { name: 'Appointment emails', exact: true })
    await expect(panel.getByText('Local preview is active.', { exact: false })).toBeVisible()
    await panel.getByRole('checkbox', { name: 'Email clients when a booking is requested, confirmed, rescheduled or cancelled.' }).check()
    const reminders = panel.getByRole('checkbox', { name: 'Send an appointment reminder.' })
    await reminders.uncheck()
    await expect(panel.getByLabel('Hours before the appointment')).toBeDisabled()
    await reminders.check()
    await panel.getByLabel('Hours before the appointment').fill('48')
    await panel.getByRole('button', { name: 'Save email settings' }).click()
    await expect(panel.getByRole('status')).toHaveText('Appointment email settings saved.')
    await page.reload()
    await expect(panel.getByLabel('Hours before the appointment')).toHaveValue('48')
    await panel.getByLabel('Hours before the appointment').fill('24')
    await panel.getByRole('button', { name: 'Save email settings' }).click()
    await expect(panel.getByRole('status')).toHaveText('Appointment email settings saved.')
    const salon = await (await request.get('http://localhost:5080/api/public/salons/lumiere-studio')).json()
    const service = salon.services[0], future = new Date(); future.setDate(future.getDate() + 35)
    if (future.getDay() === 0) future.setDate(future.getDate() + 1)
    const date = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`
    const slots = await (await request.get(`http://localhost:5080/api/public/salons/lumiere-studio/availability?serviceId=${service.id}&date=${date}`)).json()
    expect(slots.length).toBeGreaterThan(0)
    const email = `booking-${Date.now()}@browser.example`, started = Date.now()
    const result = await request.post('http://localhost:5080/api/public/salons/lumiere-studio/bookings', { data: { serviceId: service.id, staffId: slots[0].staffId, start: slots[0].start, name: 'Notification Browser Client', mobile: '0823456789', email, consent: true } })
    expect(result.ok()).toBe(true)
    const booking = await result.json()
    const appointments = await (await request.get(`http://localhost:5080/api/salon/appointments?from=${date}&to=${date}`, { headers })).json()
    appointmentId = appointments.find((a: { reference: string }) => a.reference === booking.reference).id
    const previews = process.env.SMARTSALON_PREVIEW_DIR ?? path.resolve(process.cwd(), '../backend/SmartSalon.Api/.local/mail')
    await expect.poll(async () => {
      const files = (await readdir(previews)).filter(file => file.endsWith('.eml'))
      for (const file of files) {
        const filename = path.join(previews, file)
        if ((await stat(filename)).mtimeMs < started - 1000) continue
        const body = (await readFile(filename, 'utf8')).replace(/=\r?\n/g, '').replace(/=3D/gi, '=')
        if (body.includes(email) && body.includes(booking.reference) && body.includes('Appointment request received')) return true
      }
      return false
    }, { timeout: 20_000 }).toBe(true)
    await panel.getByRole('button', { name: 'Refresh activity' }).click()
    const rows = panel.getByRole('row').filter({ hasText: booking.reference })
    await expect(rows).toHaveCount(2)
    await expect(rows.filter({ hasText: 'Booking request' })).toContainText('Saved to preview')
    await expect(rows.filter({ hasText: 'Reminder' })).toContainText('Scheduled')
    await page.evaluate(() => document.fonts.ready)
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `.impeccable/review/notifications-${width === 1440 ? 'desktop' : 'mobile'}.png`, fullPage: true, animations: 'disabled' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await page.route('**/api/salon/notifications/history', route => route.fulfill({ json: [] }))
    await panel.getByRole('button', { name: 'Refresh activity' }).click()
    await expect(panel.getByText('No appointment emails yet.', { exact: false })).toBeVisible()
    await page.unroute('**/api/salon/notifications/history')
  } finally {
    if (appointmentId) await request.put(`http://localhost:5080/api/salon/appointments/${appointmentId}/status`, { headers, data: { status: 'Cancelled' } })
    await request.put('http://localhost:5080/api/salon/notifications/settings', { headers, data: original })
  }
})
