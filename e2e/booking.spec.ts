import { expect, test } from '@playwright/test'

test('a public request persists in the owner diary and can be confirmed, rescheduled and cancelled', async ({ page, request }) => {
  const login = await request.post('http://localhost:5080/api/auth/login', { data: { email: 'owner@lumiere.example', password: process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026' } })
  expect(login.ok()).toBe(true)
  const session = await login.json()
  const salon = await (await request.get('http://localhost:5080/api/public/salons/lumiere-studio')).json()
  const service = salon.services.find((s: { name: string }) => s.name === 'Wash, cut & style')
  const future = new Date(); future.setDate(future.getDate() + 20)
  if (future.getDay() === 0) future.setDate(future.getDate() + 1)
  const date = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`
  const previous = await (await request.get(`http://localhost:5080/api/salon/appointments?from=${date}&to=${date}`, { headers: { Authorization: `Bearer ${session.accessToken}` } })).json()
  for (const row of previous.filter((a: { mobile: string; status: string }) => a.mobile === '+27820000988' && ['Pending', 'Confirmed'].includes(a.status))) {
    await request.put(`http://localhost:5080/api/salon/appointments/${row.id}/status`, { headers: { Authorization: `Bearer ${session.accessToken}` }, data: { status: 'Cancelled' } })
  }
  const name = `Browser QA ${Date.now()}`
  await page.goto('/s/lumiere-studio')
  await page.getByRole('button', { name: 'Book Wash, cut & style', exact: true }).click()
  await page.getByLabel('Appointment date').fill(date)
  await page.getByRole('button', { name: '09:00', exact: true }).click()
  await page.getByRole('button', { name: 'Your details', exact: true }).click()
  await page.getByLabel('Full name', { exact: true }).fill(name)
  await page.getByLabel('Mobile number', { exact: true }).fill('0820000988')
  await page.getByRole('checkbox', { name: /I agree that/ }).check()
  await page.getByRole('button', { name: 'Request appointment' }).click()
  await expect(page.getByRole('heading', { name: 'A little you-time, on the horizon.' })).toBeVisible()
  await expect(page.getByText("Awaiting the salon's confirmation.")).toBeVisible()
  const reference = (await page.locator('.confirmation-reference strong').textContent())!
  await expect(page.getByText('Automated messages are not enabled.', { exact: false })).toHaveCount(0)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `.impeccable/review/booking-confirmation-${width === 1440 ? 'desktop' : 'mobile'}.png`, fullPage: true, animations: 'disabled' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  const rows = await (await request.get(`http://localhost:5080/api/salon/appointments?from=${date}&to=${date}`, { headers: { Authorization: `Bearer ${session.accessToken}` } })).json()
  const appointment = rows.find((a: { reference: string }) => a.reference === reference)
  expect(appointment.serviceId).toBe(service.id)
  expect(appointment.status).toBe('Pending')
  try {
    await page.goto('/login')
    await page.getByLabel('Email address').fill('owner@lumiere.example')
    await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
    await page.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
    await page.goto('/app/appointments')
    await page.getByLabel('Diary date').fill(date)
    await page.getByLabel('Filter appointment status', { exact: true }).selectOption('Pending')
    await page.getByRole('button', { name: new RegExp(`Manage ${appointment.customerName}`) }).click()
    await page.getByLabel('Appointment status', { exact: true }).selectOption('Confirmed')
    await page.getByRole('button', { name: 'Update status', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('The diary has been updated.')
    await page.getByRole('button', { name: 'Reschedule appointment', exact: true }).click()
    await page.getByLabel('Available time', { exact: true }).selectOption({ label: '11:00' })
    await page.getByRole('button', { name: 'Save new time', exact: true }).click()
    await expect(page.getByText(/11:00 – 12:00 SAST/)).toBeVisible()
    await page.getByLabel('Appointment status', { exact: true }).selectOption('Cancelled')
    await page.getByRole('button', { name: 'Update status', exact: true }).click()
    await expect(page.getByRole('dialog').getByText('Cancelled', { exact: true })).toBeVisible()
  } finally {
    // The API cleanup also runs if a browser assertion fails; demo client history remains intentionally fictional.
    await request.put(`http://localhost:5080/api/salon/appointments/${appointment.id}/status`, { headers: { Authorization: `Bearer ${session.accessToken}` }, data: { status: 'Cancelled' } }).catch(() => undefined)
  }
})
