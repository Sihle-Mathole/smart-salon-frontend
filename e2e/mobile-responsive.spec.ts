import { expect, test, type Page } from '@playwright/test'

test.use({ hasTouch: true })
test.beforeEach(async ({ page }) => {
  // A responsive review must never send invitations, emails or booking writes.
  await page.route('**/api/**', route => ['GET', 'HEAD'].includes(route.request().method()) || /\/auth\/(login|refresh)$/.test(new URL(route.request().url()).pathname)
    ? route.continue() : route.fulfill({ status: 400, json: { title: 'Read-only browser check' } }))
})
async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('owner@lumiere.example')
  await page.getByLabel('Password', { exact: true }).fill(process.env.SMARTSALON_DEMO_PASSWORD ?? 'LocalDemo!2026')
  await page.getByRole('button', { name: 'Sign in to your salon' }).click()
  await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
}
async function fits(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
}
async function swipe(page: Page, selector: string, horizontal: boolean) {
  const target = page.locator(selector)
  await target.scrollIntoViewIfNeeded()
  const box = (await target.boundingBox())!
  const x = Math.min(box.x + box.width - 15, 300), y = Math.min(box.y + 25, 700)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - (horizontal ? 180 * i / 10 : 0), y: y - (horizontal ? 0 : 150 * i / 10) }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  // Let native momentum scrolling settle before tapping a category. A tap
  // during inertia can stop scrolling without activating the button.
  await target.evaluate(element => new Promise<void>(resolve => {
    const started = performance.now()
    let previous = element.scrollLeft, quietFrames = 0
    const frame = () => {
      const current = element.scrollLeft
      quietFrames = Math.abs(current - previous) < 1 ? quietFrames + 1 : 0
      previous = current
      if (quietFrames >= 8 || performance.now() - started > 2000) resolve()
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }))
}

test('public menu fits phones and category strip responds to a touch swipe', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/s/lumiere-studio')
    await expect(page.getByRole('button', { name: 'Book Wash, cut & style', exact: true })).toBeVisible()
    await fits(page)
    expect(await page.locator('.service-menu-price').evaluateAll(es => es.every(e => e.getBoundingClientRect().right <= innerWidth))).toBe(true)
  }
  await page.setViewportSize({ width: 320, height: 844 })
  await swipe(page, '.category-tabs', true)
  await expect.poll(() => page.locator('.category-tabs').evaluate(e => e.scrollLeft)).toBeGreaterThan(20)
  const nails = page.getByRole('button', { name: 'Nails & beauty', exact: true })
  // Chromium can consume the first tap to stop native swipe momentum. Require an
  // actual selected category, retrying the touch rather than accepting the full menu.
  await expect(async () => {
    await nails.tap()
    await expect(nails).toHaveClass('active', { timeout: 500 })
  }).toPass({ timeout: 4000 })
  await expect(page.getByRole('button', { name: 'Book Gel manicure', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Book Wash, cut & style', exact: true })).toHaveCount(0)
  const scrollBefore = await page.evaluate(() => scrollY)
  await swipe(page, '.category-tabs', false)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrollBefore)
  await expect(page.getByRole('button', { name: 'Nails & beauty', exact: true })).toHaveClass('active')
})

test('mobile navigation traps focus, dismisses, restores focus and survives resizing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await login(page)
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0)
  const trigger = page.getByRole('button', { name: 'Open navigation' })
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await page.locator('.skip-link').focus()
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await trigger.tap()
  const drawer = page.getByRole('dialog', { name: 'Salon navigation' })
  await expect(drawer).toBeVisible()
  for (let i = 0; i < 18; i++) {
    await page.keyboard.press('Tab')
    expect(await drawer.evaluate(e => e.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await trigger.tap()
  await drawer.getByRole('link', { name: 'Customers', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Every client, a familiar face.' })).toBeVisible()
  await expect(drawer).toHaveCount(0)
  await trigger.tap()
  await page.setViewportSize({ width: 1024, height: 844 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0)
  await trigger.tap()
  await page.mouse.click(380, 200)
  await expect(drawer).toHaveCount(0)
})

test('operational tables retain labels and actions without horizontal scrolling on phones and tablets', async ({ page }) => {
  test.setTimeout(60_000)
  await login(page)
  for (const route of ['/app', '/app/appointments', '/app/customers', '/app/services', '/app/reports', '/app/settings']) {
    await page.goto(route)
    // Reports legitimately has no rows when this date window has no completed visits.
    if (route === '/app/reports') await expect(page.locator('.responsive-table').first()).toBeVisible()
    else await expect(page.locator('.responsive-table tbody tr').first()).toBeVisible()
    for (const width of [320, 390, 768, 844, 1440]) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : 844 })
      await fits(page)
      if (width <= 844) expect(await page.locator('.table-scroll').evaluateAll(es => es.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true)
    }
  }
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/app/outstanding-balances')
  await expect(page.getByRole('heading', { name: 'Outstanding balances' })).toBeVisible()
  await fits(page)
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Workspace tools' })).toBeInViewport()

  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/app/appointments')
  const filter = page.getByLabel('Filter appointment status')
  expect(await filter.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16)
  expect((await filter.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: /Manage .+ appointment/ }).first().tap()
  await expect(page.getByRole('dialog', { name: 'Appointment details' })).toBeVisible()
})

test('working hours stay readable and booking recap retains date time and specialist', async ({ page }) => {
  test.setTimeout(60_000)
  const bookingDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + 3 * 86_400_000))
  const bookingLabel = new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(bookingDay + 'T12:00:00+02:00'))
  await page.setViewportSize({ width: 320, height: 844 })
  await login(page)
  await page.goto('/app/staff')
  await page.getByRole('button', { name: 'Add team member', exact: true }).tap()
  const starts = page.getByLabel('Monday start', { exact: true })
  await starts.scrollIntoViewIfNeeded()
  expect((await starts.boundingBox())!.width).toBeGreaterThanOrEqual(110)
  await expect(starts).toHaveValue('09:00')
  await expect(page.getByLabel('Monday break end', { exact: true })).toHaveValue('14:00')
  await fits(page)
  await page.getByRole('button', { name: 'Close dialog' }).tap()
  await page.goto('/app/settings')
  const opening = page.getByLabel('Monday opening', { exact: true })
  await opening.scrollIntoViewIfNeeded()
  expect((await opening.boundingBox())!.width).toBeGreaterThanOrEqual(110)
  await expect(opening).toHaveValue('09:00')
  await page.route('**/availability?*', route => route.fulfill({ json: [{ start: `${bookingDay}T07:00:00Z`, staffId: 'fixture', staffName: 'Fictional stylist' }] }))
  await page.goto('/s/lumiere-studio')
  await page.getByRole('button', { name: 'Book Wash, cut & style', exact: true }).tap()
  await page.getByLabel('Appointment date').fill(bookingDay)
  await page.locator('.time-slot').first().tap()
  await page.getByRole('button', { name: 'Your details', exact: true }).tap()
  const recap = page.getByRole('complementary', { name: 'Appointment summary' })
  await expect(recap.getByText(bookingLabel, { exact: false })).toBeVisible()
  await expect(recap.getByText('09:00 SAST')).toBeVisible()
  await expect(recap.getByText('Any available specialist')).toBeVisible()
  await fits(page)
  // A shorter landscape viewport still provides scrollable forms.
  await page.setViewportSize({ width: 844, height: 390 })
  await fits(page)
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/app/appointments')
  await page.getByRole('button', { name: 'New appointment', exact: true }).tap()
  await page.locator('.choice').first().tap()
  await page.getByRole('button', { name: 'Find a time', exact: true }).tap()
  await page.getByLabel('Appointment date').fill(bookingDay)
  await page.locator('.time-slot').first().tap()
  await page.getByRole('button', { name: 'Your details', exact: true }).tap()
  const deskRecap = page.getByRole('dialog').getByRole('complementary', { name: 'Appointment summary' })
  await expect(deskRecap.getByText('09:00 SAST')).toBeVisible()
  await expect(deskRecap.getByText('Any available specialist')).toBeVisible()
  await fits(page)
})

test('populated automation histories paginate and preserve long content', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 320, height: 844 })
  await login(page)
  for (const endpoint of ['notifications', 'staff-schedules', 'owner-summaries', 'follow-ups']) {
    await page.route(`**/api/salon/${endpoint}/history`, route => route.fulfill({ json: Array.from({ length: 7 }, (_, i) => ({ id: `${endpoint}-${i}`, reference: 'SS-' + 'A'.repeat(64), kind: 'BookingRequested', state: 'Scheduled', date: '2026-11-05', dueAt: '2026-11-05T07:00:00Z', closedAt: null, attempts: 2, deliveryMode: null, staffName: 'A stylist with a long representative name', ownerName: 'An owner with a long representative name' })) }))
  }
  await page.goto('/app/settings')
  for (const title of ['Appointment emails', 'Staff daily schedules', 'Owner daily summary', 'Follow-up messages']) {
    const panel = page.getByRole('region', { name: title, exact: true })
    await expect(panel.locator('tbody tr')).toHaveCount(5)
    await panel.getByRole('button', { name: 'Show more', exact: true }).tap()
    await expect(panel.locator('tbody tr')).toHaveCount(7)
    await panel.getByRole('button', { name: 'Show fewer', exact: true }).tap()
    await expect(panel.locator('tbody tr')).toHaveCount(5)
  }
  await fits(page)
  expect(await page.locator('.table-scroll').evaluateAll(es => es.every(e => e.scrollWidth <= e.clientWidth + 1))).toBe(true)
  await page.goto('/app/calendar')
  await page.getByRole('button', { name: 'Week', exact: true }).tap()
  await swipe(page, '.calendar-week', true)
  await expect.poll(() => page.locator('.calendar-week').evaluate(e => e.scrollLeft)).toBeGreaterThan(20)
})
