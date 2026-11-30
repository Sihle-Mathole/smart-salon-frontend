import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

async function fixture(page: Page, role = 'Owner', blockedStorage = false) {
  if (blockedStorage) await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error('Storage unavailable') }; Storage.prototype.setItem = () => { throw new Error('Storage unavailable') } })
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: 'Synthetic Team Member', role, salonName: 'Fictional Studio', salonSlug: 'fictional-studio', staffId: role === 'Stylist' ? 'stylist-1' : null } })
    if (path === '/api/salon/appointments' || path === '/api/salon/customers') return route.fulfill({ json: [] })
    throw new Error(`Unexpected sidebar request ${path}`)
  })
}
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function capture(page: Page, state: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/sidebar-${state}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }

test('desktop toggle expands content, retains named icon links and remembers its preference', async ({ page }) => {
  await fixture(page)
  for (const width of [768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/app/appointments')
    if (await page.getByRole('button', { name: 'Expand sidebar', exact: true }).count()) await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click()
    const before = (await page.locator('.workspace').boundingBox())!.width
    if ([1024, 1440].includes(width)) await capture(page, 'expanded')
    const toggle = page.getByRole('button', { name: 'Collapse sidebar', exact: true }); await expect(toggle).toHaveAttribute('aria-expanded', 'true'); await toggle.click()
    await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('aside.sidebar')).toHaveCSS('width', '76px'); expect((await page.locator('.workspace').boundingBox())!.width).toBeGreaterThan(before)
    const appointments = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Appointments', exact: true }); await expect(appointments).toHaveAttribute('aria-current', 'page'); await expect(appointments).toHaveAttribute('title', 'Appointments'); await expect(appointments.locator('.sidebar-label')).toBeHidden()
    expect((await appointments.boundingBox())!.height).toBeGreaterThanOrEqual(44); await fits(page)
    if ([1024, 1440].includes(width)) await capture(page, 'collapsed')
    await page.reload(); await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toBeVisible(); await expect(page.locator('aside.sidebar')).toHaveCSS('width', '76px')
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Customers', exact: true }).click(); await expect(page).toHaveURL(/\/app\/customers$/); await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toBeVisible()
    const expand = page.getByRole('button', { name: 'Expand sidebar', exact: true }); await expand.focus(); await page.keyboard.press('Space'); await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeFocused(); await fits(page)
  }
})
test('desktop preference preserves full mobile drawer, dismissal and restoration across breakpoints', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
  for (const width of [320, 390, 760]) {
    await page.setViewportSize({ width, height: 844 }); const open = page.getByRole('button', { name: 'Open navigation', exact: true }); await expect(open).toBeVisible(); await expect(page.locator('aside.sidebar')).toHaveCount(0); await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0); await fits(page)
    await open.click(); const dialog = page.getByRole('dialog', { name: 'Salon navigation' }); await expect(dialog).toBeVisible(); await expect(dialog.getByRole('link', { name: 'Appointments', exact: true }).locator('.sidebar-label')).toBeVisible(); await fits(page)
    if (width === 390) await capture(page, 'mobile-drawer')
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(open).toBeFocused()
    await open.click(); await dialog.getByRole('link', { name: 'Customers', exact: true }).click(); await expect(page).toHaveURL(/\/app\/customers$/); await expect(dialog).toHaveCount(0)
  }
  await page.setViewportSize({ width: 1440, height: 900 }); await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toBeVisible(); await expect(page.locator('aside.sidebar')).toHaveCSS('width', '76px'); await fits(page)
})
test('icon rail keeps role permissions and bottom actions accessible in a short window', async ({ page }) => {
  for (const role of ['Stylist', 'Receptionist', 'Owner']) {
    await page.unrouteAll(); await fixture(page, role); await page.setViewportSize({ width: 1024, height: 600 }); await page.goto('/app/appointments'); if (await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).count()) await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
    const nav = page.getByRole('navigation', { name: 'Main navigation' }); await expect(nav.getByRole('link', { name: 'Reports', exact: true })).toHaveCount(role === 'Owner' ? 1 : 0); await expect(nav.getByRole('link', { name: 'Cash-up', exact: true })).toHaveCount(role === 'Stylist' ? 0 : 1); await expect(nav.getByRole('link', { name: 'My earnings', exact: true })).toHaveCount(role === 'Stylist' ? 1 : 0)
    const signOut = page.getByRole('button', { name: 'Sign out Synthetic Team Member', exact: true }); await signOut.focus(); await expect(signOut).toBeInViewport(); await expect(signOut).toBeFocused(); await expect(page.getByRole('link', { name: 'Your booking page', exact: true })).toHaveAttribute('target', '_blank'); await fits(page)
  }
})
test('sidebar still toggles when browser storage is unavailable', async ({ page }) => {
  await fixture(page, 'Owner', true); const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click(); await expect(page.getByRole('button', { name: 'Expand sidebar', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click(); await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeVisible(); expect(errors).toEqual([])
})

test('left rail hover reveals labels without reflow or focus theft and pinning saves the full sidebar', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
  const sidebar = page.getByRole('complementary', { name: 'Salon navigation', exact: true })
  const workspace = page.locator('.workspace'); const original = (await workspace.boundingBox())!
  const search = page.getByRole('textbox', { name: 'Search appointments' }); await search.focus()
  await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await expect(sidebar).toHaveCSS('width', '236px')
  await expect(sidebar.getByRole('link', { name: 'Appointments', exact: true }).locator('.sidebar-label')).toBeVisible(); await expect(search).toBeFocused()
  const flyout = (await workspace.boundingBox())!; expect(flyout.x).toBe(original.x); expect(flyout.width).toBe(original.width); await fits(page); await capture(page, 'hover')
  expect(await page.evaluate(() => localStorage.getItem('smart-salon:sidebar-collapsed'))).toBe('true')
  await page.keyboard.press('Escape'); await expect(sidebar).not.toHaveClass(/sidebar-flyout/); await expect(search).toBeFocused()
  await page.mouse.move(600, 150); await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await sidebar.getByRole('link', { name: 'Customers', exact: true }).hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/)
  await page.mouse.move(600, 150); await expect(sidebar).not.toHaveClass(/sidebar-flyout/); await expect(sidebar).toHaveCSS('width', '76px')
  await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await sidebar.getByRole('button', { name: 'Pin navigation open', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeFocused(); await page.mouse.move(600, 150); await expect(page.locator('aside.sidebar')).toHaveCSS('width', '236px'); await capture(page, 'hover-pinned')
  expect(await page.evaluate(() => localStorage.getItem('smart-salon:sidebar-collapsed'))).toBe('false')
  await page.reload(); await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Pin navigation open', exact: true })).toHaveCount(0)
})

test('left flyout retains role filters and keyboard focus with independently scrollable navigation', async ({ page }) => {
  for (const role of ['Owner', 'Receptionist', 'Stylist']) {
    await page.unrouteAll(); await fixture(page, role); await page.setViewportSize({ width: 1024, height: 600 }); await page.goto('/app/appointments')
    await expect(page.locator('.sidebar-toggle')).toBeVisible()
    if (await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).count()) await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
    const sidebar = page.locator('aside.sidebar'); await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/)
    const nav = sidebar.getByRole('navigation', { name: 'Main navigation' }); await expect(nav.getByRole('link', { name: 'Reports', exact: true })).toHaveCount(role === 'Owner' ? 1 : 0); await expect(nav.getByRole('link', { name: 'My earnings', exact: true })).toHaveCount(role === 'Stylist' ? 1 : 0)
    await nav.getByRole('link', { name: 'Appointments', exact: true }).focus(); await page.keyboard.press('Tab'); await expect(nav.getByRole('link', { name: 'Calendar', exact: true })).toBeFocused()
    await page.mouse.move(600, 150); await page.waitForTimeout(230); await expect(sidebar).toHaveClass(/sidebar-flyout/)
    await page.getByRole('textbox', { name: 'Search appointments' }).focus(); await expect(sidebar).not.toHaveClass(/sidebar-flyout/)
    await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await expect(sidebar).toHaveCSS('width', '236px'); const signOut = sidebar.getByRole('button', { name: 'Sign out Synthetic Team Member', exact: true }); await signOut.focus(); await expect(signOut).toBeInViewport(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await fits(page)
    if (role === 'Owner') await capture(page, 'hover-short')
    await page.keyboard.press('Escape'); await expect(sidebar).not.toHaveClass(/sidebar-flyout/)
  }
})

test('left hover cancels brief entry, supports reduced motion and never becomes a mobile drawer automatically', async ({ page }) => {
  await fixture(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
  const sidebar = page.locator('aside.sidebar'); await sidebar.hover(); await page.mouse.move(600, 150); await page.waitForTimeout(200); await expect(sidebar).not.toHaveClass(/sidebar-flyout/)
  await sidebar.dispatchEvent('pointerover', { pointerType: 'touch' }); await page.waitForTimeout(150); await expect(sidebar).not.toHaveClass(/sidebar-flyout/)
  await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).click(); const contentWidth = (await page.locator('#main-content').boundingBox())!.width
  await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await expect(sidebar).toHaveCSS('transition-duration', '0s'); expect((await page.locator('#main-content').boundingBox())!.width).toBe(contentWidth)
  await page.mouse.move(600, 150); await sidebar.hover(); await page.waitForTimeout(240); await expect(sidebar).toHaveClass(/sidebar-flyout/)
  await page.setViewportSize({ width: 390, height: 844 }); await expect(page.getByRole('dialog', { name: 'Salon navigation', exact: true })).toHaveCount(0)
  await page.getByRole('dialog', { name: 'Workspace tools', exact: true }).getByRole('button', { name: 'Close side panel', exact: true }).click(); await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  const mobile = page.getByRole('dialog', { name: 'Salon navigation', exact: true }); await expect(mobile.getByRole('link', { name: 'Appointments', exact: true }).locator('.sidebar-label')).toBeVisible(); await expect(mobile.getByRole('button', { name: 'Pin navigation open', exact: true })).toHaveCount(0); await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 768, height: 900 }); await expect(sidebar).toHaveCSS('width', '76px'); await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/); await fits(page); await capture(page, 'hover-tablet')
})

test('left hover matches the right panel reveal and keeps icons stationary during reversal', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click()
  const sidebar = page.locator('aside.sidebar'); const icon = sidebar.getByRole('link', { name: 'Appointments', exact: true }).locator('svg')
  const before = (await icon.boundingBox())!; const workspace = (await page.locator('.workspace').boundingBox())!
  // Start recording before hover so assertion/automation overhead cannot miss the short reveal.
  const samplesPromise = sidebar.evaluate(async node => {
    const result: { width: number; x: number; y: number; opacity: number }[] = []
    for (let i = 0; i < 48; i++) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      const svg = node.querySelector('[aria-label="Appointments"] svg')!.getBoundingClientRect()
      result.push({ width: node.getBoundingClientRect().width, x: svg.x, y: svg.y, opacity: Number(getComputedStyle(node.querySelector('.sidebar-label')!).opacity) })
    }
    return result
  })
  await sidebar.hover(); await expect(sidebar).toHaveClass(/sidebar-flyout/)
  const timing = await page.evaluate(() => {
    const left = getComputedStyle(document.querySelector('aside.sidebar')!)
    const right = getComputedStyle(document.querySelector('.workspace-panel')!)
    const label = getComputedStyle(document.querySelector('aside.sidebar .sidebar-label')!)
    return { left: [left.transitionProperty, left.transitionDuration, left.transitionTimingFunction], right: [right.transitionProperty, right.transitionDuration, right.transitionTimingFunction], labelTransform: label.transform, labelDelay: label.transitionDelay }
  })
  expect(timing.left).toEqual(timing.right); expect(timing.labelTransform).toBe('none'); expect(timing.labelDelay).toBe('0s')
  const samples = await samplesPromise
  expect(samples.some(sample => sample.width > 76 && sample.width < 235)).toBeTruthy()
  expect(samples.every(sample => sample.opacity === 1)).toBeTruthy()
  for (const sample of samples) { expect(Math.abs(sample.x - before.x)).toBeLessThan(1); expect(Math.abs(sample.y - before.y)).toBeLessThan(1) }
  expect((await page.locator('.workspace').boundingBox())!.width).toBe(workspace.width)
  await page.mouse.move(600, 150); await expect(sidebar).not.toHaveClass(/sidebar-flyout/); await page.mouse.move(38, 300); await expect(sidebar).toHaveClass(/sidebar-flyout/); await expect(sidebar).toHaveCSS('width', '236px'); await fits(page)
  await capture(page, 'smooth')
})
