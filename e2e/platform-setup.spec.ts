import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

// Known synthetic QR payload; never an actual administrator credential.
const qr = JSON.parse(readFileSync(new URL('./fixtures/platform-setup-qr.json', import.meta.url), 'utf8'))
const token = 'A'.repeat(64)
async function fixture(page: Page, options: { resume?: boolean; expired?: boolean; invalidLink?: boolean; network?: boolean; email?: string } = {}) {
  const state = { active: options.resume ?? false, confirmed: false, attempts: 0 }
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/auth/refresh') return route.fulfill({ status: 401, json: {} })
    if (!path.startsWith('/api/auth/platform/setup/')) throw new Error(`Unexpected API request ${path}`)
    expect(route.request().method()).toBe('POST')
    const details = { ...qr, name: 'Synthetic operator', email: options.email ?? 'operator@example.test', expiresAt: new Date(Date.now() + (options.expired ? 1200 : 600000)).toISOString() }
    if (options.network) return route.fulfill({ status: 503, json: { title: 'Setup is temporarily unavailable. Try again.' } })
    if (path.endsWith('/session')) return state.active && !state.confirmed ? route.fulfill({ json: details }) : route.fulfill({ status: 401, json: { title: 'Request a new setup link to continue.' } })
    if (path.endsWith('/request')) return route.fulfill({ json: { message: 'If this email is eligible, a link will arrive shortly.' } })
    if (path.endsWith('/begin')) {
      if (options.invalidLink) return route.fulfill({ status: 400, json: { title: 'This link is invalid, expired or already used. Request a new link and try again.' } })
      const body = route.request().postDataJSON(); expect(body.token).toBe(token); expect(body.password).toBe('FixtureOnly!2026')
      state.active = true
      return route.fulfill({ headers: { 'set-cookie': 'smart_salon_platform_setup=synthetic-setup; HttpOnly; SameSite=Strict; Path=/api/auth/platform/setup' }, json: details })
    }
    if (path.endsWith('/confirm')) {
      expect(route.request().postDataJSON()).toEqual({ code: state.attempts === 0 ? '000000' : '123456' })
      state.attempts++
      if (state.attempts === 1) return route.fulfill({ status: 400, json: { title: 'That code was not accepted. Try the current code. 4 attempts remaining.' } })
      state.confirmed = true
      return route.fulfill({ json: { accessToken: 'synthetic-platform-token', name: 'Synthetic operator', expiresAt: new Date(Date.now() + 600000).toISOString() } })
    }
    throw new Error(`Unhandled setup endpoint ${path}`)
  })
  return state
}
async function password(page: Page) {
  await page.getByLabel('New password', { exact: true }).fill('FixtureOnly!2026')
  await page.getByLabel('Confirm password', { exact: true }).fill('FixtureOnly!2026')
  await page.getByRole('button', { name: 'Continue to authenticator' }).click()
}
async function capture(page: Page, name: string) {
  await page.evaluate(() => scrollTo(0, 0))
  await page.screenshot({ path: `.impeccable/review/setup-${name}-${page.viewportSize()!.width}.png`, fullPage: true, animations: 'disabled' })
}
async function fits(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1) }

test('guided password, QR, manual fallback and confirmation work across viewport sizes', async ({ page }) => {
  await mkdir('.impeccable/review', { recursive: true })
  for (const width of [320, 390, 768, 1440]) {
    await page.unrouteAll(); await fixture(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/setup#token=' + token)
    await expect(page.getByRole('heading', { name: 'Choose your admin password.' })).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/setup$/)
    await fits(page)
    if (width === 390 || width === 1440) await capture(page, 'password')
    await password(page)
    await expect(page.getByRole('heading', { name: 'Connect your authenticator.' })).toBeFocused()
    await expect(page.getByRole('img', { name: 'Scan this QR code with your authenticator app' })).toBeVisible()
    await fits(page)
    if (width === 390 || width === 1440) await capture(page, 'qr')
    await page.getByText('Can’t scan the QR code?', { exact: true }).click()
    await expect(page.getByText(qr.manualKey, { exact: true })).toBeVisible(); await fits(page)
    if (width === 390 || width === 1440) await capture(page, 'manual')
    await page.getByLabel('Authenticator code', { exact: true }).fill('000000')
    await page.getByRole('button', { name: 'Confirm authenticator' }).click()
    await expect(page.getByRole('alert')).toContainText('4 attempts remaining')
    if (width === 390 || width === 1440) await capture(page, 'code-error')
    await page.getByLabel('Authenticator code', { exact: true }).fill('123456')
    await page.getByRole('button', { name: 'Confirm authenticator' }).click()
    await expect(page.getByRole('heading', { name: 'Your admin access is ready.' })).toBeVisible()
    await expect(page.getByRole('img')).toHaveCount(0)
    await fits(page)
    if (width === 390 || width === 1440) await capture(page, 'complete')
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
    expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([])
    // Leave the provider branch to clear its memory-only dashboard session.
    await page.goto('/admin/login')
  }
})
test('expired links, request links, validation and network recovery are usable', async ({ page }) => {
  await fixture(page, { invalidLink: true }); await page.goto('/admin/setup#token=' + token)
  await page.getByLabel('New password', { exact: true }).fill('FixtureOnly!2026')
  await page.getByLabel('Confirm password', { exact: true }).fill('DoesNotMatch!2026')
  await page.getByRole('button', { name: 'Continue to authenticator' }).click()
  await expect(page.getByText('Your passwords must match.')).toBeVisible()
  await password(page); await expect(page.getByRole('alert')).toContainText('invalid, expired or already used')
  await page.getByRole('button', { name: 'Request a new setup link' }).click()
  await page.getByLabel('Admin email address').fill('operator@example.test')
  await page.getByRole('button', { name: 'Send setup link' }).click()
  await expect(page.getByRole('status')).toContainText('If this email is eligible')
  await page.setViewportSize({ width: 390, height: 900 }); await capture(page, 'requested')
  await page.unrouteAll(); await fixture(page, { network: true }); await page.goto('/admin/setup')
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  await expect(page.getByRole('button', { name: 'Send setup link' })).toBeVisible()
  await capture(page, 'network-error')
})
test('unfinished setup resumes on reload and expiry removes QR material', async ({ page }) => {
  await fixture(page, { resume: true }); await page.goto('/admin/setup')
  await expect(page.getByRole('heading', { name: 'Connect your authenticator.' })).toBeVisible()
  await page.reload(); await expect(page.getByRole('img')).toBeVisible()
  await page.unrouteAll(); await fixture(page, { resume: true, expired: true }); await page.goto('/admin/setup')
  await expect(page.getByRole('img')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Set up admin access.' })).toBeVisible({ timeout: 4000 })
  await expect(page.getByRole('img')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send setup link' })).toBeVisible()
})
test('admin sign-in links to setup and setup links back to sign-in', async ({ page }) => {
  await fixture(page); await page.goto('/admin/login')
  await page.getByRole('link', { name: 'Set up admin access', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Set up admin access.' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to admin sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Platform sign in' })).toBeVisible()
})

test('long operator addresses wrap on a narrow phone', async ({ page }) => {
  await fixture(page, { resume: true, email: 'operator'.repeat(9) + '@' + 'example'.repeat(9) + '.test' })
  await page.setViewportSize({ width: 320, height: 900 }); await page.goto('/admin/setup')
  await expect(page.getByRole('heading', { name: 'Connect your authenticator.' })).toBeVisible()
  await fits(page)
  await page.getByText('Can’t scan the QR code?', { exact: true }).click()
  await fits(page)
})
