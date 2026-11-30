import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const appointment = { id: 'visit-panel', reference: 'SS-SYNTHETIC-PANEL', customerName: 'Fictional Visit Client', mobile: null, serviceName: 'Wash and style', serviceId: 'service-1', staffId: 'staff-1', staffName: 'Synthetic Stylist', staffColor: '#245849', start: new Date(Date.now() - 3 * 3600000).toISOString(), end: new Date(Date.now() - 2 * 3600000).toISOString(), price: 250, status: 'Completed' }
async function fixture(page: Page, role = 'Owner', long = false, demo = false) {
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ json: { accessToken: 'synthetic', expiresAt: new Date(Date.now() + 3600000).toISOString(), name: long ? 'Synthetic Team Member With An Exceptionally Long Family Name' : 'Synthetic Team Member', role, salonName: long ? 'Fictional Salon With A Very Long Workspace Name' : 'Fictional Studio', salonSlug: demo ? 'lumiere-studio' : 'fictional-studio', staffId: role === 'Stylist' ? 'staff-1' : null } })
    if (path === '/api/salon/appointments') return route.fulfill({ json: [appointment] })
    if (path === '/api/salon/customers' || path === '/api/salon/staff') return route.fulfill({ json: [] })
    if (path === '/api/salon/appointments/visit-panel/checkout') return route.fulfill({ json: { appointmentId: appointment.id, reference: appointment.reference, clientName: appointment.customerName, serviceName: appointment.serviceName, staffName: appointment.staffName, start: appointment.start, end: appointment.end, appointmentStatus: appointment.status, price: 250, paid: 250, balance: 0, paymentStatus: 'Paid', canComplete: false, canPay: false, payments: [] } })
    throw new Error(`Unexpected panel request: ${route.request().method()} ${path}`)
  })
}
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy() }
async function capture(page: Page, state: string) { await mkdir('.impeccable/review', { recursive: true }); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `.impeccable/review/workspace-panel-${state}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' }) }

test('right rail gives up exactly 320px of desktop content and supports keyboard card history', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments')
  const main = page.locator('#main-content'); const before = (await main.boundingBox())!.width
  const rail = page.getByRole('navigation', { name: 'Workspace tools' }); expect((await rail.boundingBox())!.x).toBe(1384)
  await capture(page, 'rail')
  const open = rail.getByRole('button', { name: 'Open Workspace panel', exact: true }); await open.focus(); await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Your workspace', exact: true })).toBeFocused()
  await expect.poll(async () => Math.round((await main.boundingBox())!.width)).toBe(Math.round(before - 320))
  await expect(page.locator('.workspace-panel-drawer')).toHaveCSS('width', '320px'); await fits(page)
  await capture(page, 'workspace')
  await page.getByRole('button', { name: 'Account & access', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Account & access', exact: true })).toBeFocused()
  await rail.getByRole('button', { name: 'Open Selected visit panel', exact: true }).click(); await expect(page.getByText('No visit selected.', { exact: false })).toBeVisible()
  await capture(page, 'empty')
  await rail.getByRole('button', { name: 'Open Workspace panel', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Account & access', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Back to previous card' }).click(); await expect(page.getByRole('heading', { name: 'Your workspace', exact: true })).toBeFocused(); await expect(page.getByRole('button', { name: 'Back to previous card' })).toHaveCount(0)
  await page.keyboard.press('Escape'); await expect(rail.getByRole('button', { name: 'Open Workspace panel', exact: true })).toBeFocused()
  await expect.poll(async () => Math.round((await main.boundingBox())!.width)).toBe(Math.round(before))
})

test('selected diary visit drives cards, checkout context and cleanup on leaving the page', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments')
  await page.getByRole('button', { name: "Manage Fictional Visit Client's appointment" }).click(); await page.getByRole('button', { name: 'View in side panel' }).click()
  const panel = page.getByRole('complementary', { name: 'Workspace side panel' })
  await expect(panel.getByRole('heading', { name: appointment.customerName })).toBeVisible(); await expect(panel.getByText(appointment.staffName, { exact: true })).toBeVisible()
  await capture(page, 'visit')
  await panel.getByRole('button', { name: 'Booking reference', exact: true }).click(); await expect(panel.getByText(appointment.reference, { exact: true })).toBeVisible(); await capture(page, 'reference')
  await panel.getByRole('button', { name: 'Back to previous card' }).click(); await panel.getByRole('link', { name: 'Open checkout', exact: true }).click(); await expect(page).toHaveURL(/\/checkout$/)
  await page.getByRole('button', { name: 'Open Selected visit panel', exact: true }).click(); await expect(panel.getByRole('heading', { name: appointment.customerName })).toBeVisible()
  await panel.getByRole('button', { name: 'Close side panel' }).click(); await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Customers', exact: true }).click()
  await page.getByRole('button', { name: 'Open Selected visit panel', exact: true }).click(); await expect(panel.getByText('No visit selected.', { exact: false })).toBeVisible()
})

test('phone and tablet drawers preserve page width, trap focus and restore their launcher', async ({ page }) => {
  await fixture(page, 'Owner', false, true)
  for (const width of [320, 390, 768, 1100]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto('/app/appointments'); await fits(page)
    const before = (await page.locator('#main-content').boundingBox())!.width
    const trigger = page.getByRole('button', { name: 'Open workspace tools', exact: true }); await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Workspace tools', exact: true }); await expect(dialog).toBeVisible(); await fits(page)
    expect((await page.locator('#main-content').boundingBox())!.width).toBe(before)
    await dialog.getByRole('button', { name: 'Open Workspace panel', exact: true }).click(); await dialog.getByRole('button', { name: 'Account & access', exact: true }).click()
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); expect(await dialog.evaluate(node => node.contains(document.activeElement))).toBeTruthy() }
    if ([320, 390, 768].includes(width)) await capture(page, 'drawer')
    await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(page.getByRole('button', { name: 'Open workspace tools', exact: true })).toBeFocused()
  }
})

test('page selection navigates and role-specific shortcuts exclude restricted destinations', async ({ page }) => {
  for (const role of ['Owner', 'Receptionist', 'Stylist']) {
    await page.unrouteAll(); await fixture(page, role); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments'); await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).click()
    const select = page.getByLabel('Page', { exact: true }); const options = await select.locator('option').allTextContents()
    expect(options).toContain(role === 'Stylist' ? 'My earnings' : 'Cash-up'); expect(options).not.toContain(role === 'Stylist' ? 'Cash-up' : 'My earnings')
    await select.selectOption('/app/calendar'); await page.getByRole('button', { name: 'Open selected page', exact: true }).click(); await expect(page).toHaveURL(/\/app\/calendar$/); await expect(page.getByRole('button', { name: 'Open Workspace panel', exact: true })).toHaveAttribute('aria-expanded', 'false')
    if (role === 'Stylist') {
      await page.goto('/app/appointments'); await page.getByRole('button', { name: "Manage Fictional Visit Client's appointment" }).click(); await page.getByRole('button', { name: 'View in side panel' }).click()
      await expect(page.getByRole('complementary', { name: 'Workspace side panel' }).getByRole('link', { name: 'Open checkout' })).toHaveCount(0)
    }
  }
})

test('long profile content, reduced motion and live breakpoint changes remain usable', async ({ page }) => {
  await fixture(page, 'Owner', true); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width: 1280, height: 640 }); await page.goto('/app/appointments')
  await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).click(); await expect(page.locator('.workspace-panel')).toHaveCSS('transition-duration', '0s'); await fits(page); await capture(page, 'long')
  await page.setViewportSize({ width: 320, height: 568 }); await expect(page.getByRole('dialog', { name: 'Workspace tools', exact: true })).toBeVisible(); await fits(page); await capture(page, 'long')
  await page.getByRole('dialog', { name: 'Workspace tools', exact: true }).getByRole('button', { name: 'Account & access', exact: true }).scrollIntoViewIfNeeded(); await expect(page.getByRole('button', { name: 'Close side panel' })).toBeInViewport()
  await page.setViewportSize({ width: 1440, height: 900 }); await expect(page.getByRole('dialog', { name: 'Workspace tools', exact: true })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Your workspace', exact: true })).toBeVisible(); await fits(page)
})

test('hover previews float without reflow or focus theft, pinning locks them and unpinning restores dismissal', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments')
  const panel = page.getByRole('complementary', { name: 'Workspace side panel' })
  const main = page.locator('#main-content'); const originalWidth = (await main.boundingBox())!.width
  const search = page.getByRole('textbox', { name: 'Search appointments' }); await search.focus()
  await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).hover()
  await expect(panel).toHaveClass(/workspace-panel-preview/); await expect(panel.getByRole('heading', { name: 'Your workspace', exact: true })).toBeVisible(); await expect(search).toBeFocused()
  expect((await main.boundingBox())!.width).toBe(originalWidth); await fits(page); await capture(page, 'hover')
  await page.keyboard.press('Escape'); await expect(panel).not.toHaveClass(/workspace-panel-open/); await expect(search).toBeFocused()
  await page.mouse.move(600, 160); await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).hover(); await expect(panel).toHaveClass(/workspace-panel-preview/)
  await panel.getByRole('button', { name: 'Account & access', exact: true }).hover(); await expect(panel.getByRole('heading', { name: 'Your workspace', exact: true })).toBeVisible()
  await page.mouse.move(600, 160); await expect(panel).not.toHaveClass(/workspace-panel-open/)
  await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).hover(); await expect(panel).toHaveClass(/workspace-panel-preview/)
  await panel.getByRole('button', { name: 'Pin side panel', exact: true }).click(); await expect(panel.getByRole('button', { name: 'Unpin side panel' })).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.move(600, 160); await expect(panel).toHaveClass(/workspace-panel-open/); await expect(panel).not.toHaveClass(/workspace-panel-preview/)
  await expect.poll(async () => Math.round((await main.boundingBox())!.width)).toBe(Math.round(originalWidth - 320)); await capture(page, 'pinned')
  await panel.getByRole('button', { name: 'Unpin side panel' }).click(); await page.mouse.move(600, 160); await expect(panel).not.toHaveClass(/workspace-panel-open/)
  await expect.poll(async () => Math.round((await main.boundingBox())!.width)).toBe(Math.round(originalWidth))
  await page.setViewportSize({ width: 1280, height: 800 }); await page.getByRole('button', { name: 'Open Workspace panel', exact: true }).hover(); await expect(panel).toHaveClass(/workspace-panel-preview/); await fits(page); await capture(page, 'hover')
})

test('hover dismissal cancels on re-entry, preserves keyboard interaction and respects touch and breakpoints', async ({ page }) => {
  await fixture(page); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/app/appointments')
  const panel = page.getByRole('complementary', { name: 'Workspace side panel' })
  const workspace = page.getByRole('button', { name: 'Open Workspace panel', exact: true })
  await workspace.hover(); await page.mouse.move(600, 160); await page.waitForTimeout(200); await expect(panel).not.toHaveClass(/workspace-panel-open/)
  await workspace.hover(); await expect(panel).toHaveClass(/workspace-panel-preview/)
  await page.getByRole('button', { name: 'Open Selected visit panel', exact: true }).hover(); await expect(panel.getByRole('heading', { name: 'Selected visit', exact: true })).toBeVisible()
  await workspace.hover(); await expect(panel.getByRole('heading', { name: 'Your workspace', exact: true })).toBeVisible()
  await page.mouse.move(600, 160); await workspace.hover(); await page.waitForTimeout(250); await expect(panel).toHaveClass(/workspace-panel-preview/)
  await workspace.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await expect(panel.getByRole('button', { name: 'Account & access', exact: true })).toBeFocused()
  await page.mouse.move(600, 160); await page.waitForTimeout(250); await expect(panel).toHaveClass(/workspace-panel-preview/)
  await page.keyboard.press('Enter'); await expect(panel.getByRole('heading', { name: 'Account & access', exact: true })).toBeFocused(); await page.keyboard.press('Escape'); await expect(workspace).toBeFocused()
  await workspace.hover(); await expect(panel).toHaveClass(/workspace-panel-preview/); await workspace.click(); await expect(panel).not.toHaveClass(/workspace-panel-preview/); await page.mouse.move(600, 160); await expect(panel).toHaveClass(/workspace-panel-open/)
  await panel.getByRole('button', { name: 'Close side panel' }).click(); await workspace.dispatchEvent('pointerover', { pointerType: 'touch' }); await page.waitForTimeout(160); await expect(panel).not.toHaveClass(/workspace-panel-open/)
  await workspace.hover(); await expect(panel).toHaveClass(/workspace-panel-preview/); await page.setViewportSize({ width: 390, height: 844 }); await expect(page.getByRole('dialog', { name: 'Workspace tools', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Open workspace tools', exact: true }).click(); await expect(page.getByRole('dialog', { name: 'Workspace tools', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Pin side panel', exact: true })).toHaveCount(0); await page.keyboard.press('Escape')
})
