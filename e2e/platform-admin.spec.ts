import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

// Synthetic platform data. All API traffic is intercepted; these tests cannot send email.
const now = new Date().toISOString()
const id = '11111111-2222-3333-4444-555555555555'
const kinds = ['Account emails', 'Appointment emails', 'Staff schedules', 'Owner summaries', 'Follow-ups']
async function fixture(page: Page, options: { empty?: boolean; expired?: boolean; error?: boolean } = {}) {
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url()), path = url.pathname
    if (path === '/api/auth/refresh') return route.fulfill({ status: 401, json: {} })
    if (path === '/api/auth/platform/login') return route.fulfill({ json: { accessToken: 'synthetic-platform-token', name: 'Test operator', expiresAt: new Date(Date.now() + (options.expired ? 1500 : 600000)).toISOString() } })
    expect(route.request().method()).toBe('GET')
    expect(route.request().headers().authorization).toBe('Bearer synthetic-platform-token')
    if (options.error) return route.fulfill({ status: 503, json: { title: 'Platform data is temporarily unavailable.' } })
    const data: Record<string, unknown> = {
      '/api/platform/overview': { salons: 21, users: 84, verifiedUsers: 79, activeMemberships: 73, bookingsLast24Hours: 106 },
      '/api/platform/salons': { page: Number(url.searchParams.get('page') ?? 1), pageSize: 20, total: options.empty ? 0 : 21, items: options.empty ? [] : [{ id, name: url.searchParams.get('page') === '2' ? 'Second page salon' : 'Synthetic salon with a long workspace name for responsive checks', slug: 'synthetic-salon-with-a-long-booking-address', createdAt: now, activeMembers: 7, verifiedOwners: 1, bookingsLast30Days: 142, lastBookingAt: now }] },
      '/api/platform/automations': { asOf: now, deliveryMode: 'Preview', queues: kinds.map((kind, i) => ({ kind, pending: i + 1, retrying: 1, overdue: 0, failed: 1, processed: 50, skipped: 0, expired: 0 })), issues: options.empty ? [] : [{ id, salonId: id, kind: 'Appointment emails', state: 'Retrying', attempts: 2, dueAt: now, nextAttemptAt: now }] },
      '/api/platform/health': { asOf: now, database: 'Connected', databaseCheckMs: 12, runtime: { startedAt: now, requestsLastMinute: 106, serverErrorsLastMinute: 2, averageResponseMs: 38, workers: kinds.map((name, i) => ({ name, status: i === 0 ? 'Recent error' : i === 1 ? 'Stale' : i === 2 ? 'Not observed' : 'Polling', lastPollAt: i === 2 ? null : now, lastErrorAt: i === 0 ? now : null })) } },
      '/api/platform/audit': options.empty ? [] : [{ id, actorId: id, event: 'Viewed /api/platform/automations', at: now }],
    }
    expect(data[path], `Unexpected API call ${path}`).toBeDefined()
    await route.fulfill({ json: data[path] })
  })
}
async function login(page: Page) {
  await page.goto('/admin/login')
  await page.getByLabel('Email address').fill('operator@example.test')
  await page.getByLabel('Password', { exact: true }).fill('SyntheticOnly!2026')
  await page.getByLabel('Authenticator code', { exact: true }).fill('123456')
  await page.getByRole('button', { name: 'Sign in to platform' }).click()
  await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible()
}
async function fits(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  if ((page.viewportSize()?.width ?? 1440) <= 760) {
    for (const table of await page.locator('.table-scroll').all()) {
      expect(await table.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
    }
  }
}

test('platform sections fit phones, tablets and desktop with labelled records', async ({ page }) => {
  await fixture(page); await login(page)
  await mkdir('.impeccable/review', { recursive: true })
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width > 1000 ? 1000 : 844 })
    for (const [label, heading, file] of [['Overview', 'Platform overview', 'overview'], ['Salons', 'Salons', 'salons'], ['Automations', 'Email and automations', 'automations'], ['System health', 'System health', 'health'], ['Audit history', 'Audit history', 'audit']]) {
      await page.getByRole('navigation', { name: 'Platform navigation' }).getByRole('link', { name: label, exact: true }).click()
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled()
      await expect(page.getByText(/^As of |salons · As of /)).toBeVisible()
      await fits(page)
      if (width === 390 || width === 1440) {
        await page.evaluate(() => scrollTo(0, 0))
        await page.screenshot({ path: `.impeccable/review/platform-${file}-${width}.png`, fullPage: true, animations: 'disabled' })
      }
    }
  }
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([])
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Platform sign in' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Platform navigation' })).toHaveCount(0)
})

test('salon search, pagination, refresh and memory-only session work', async ({ page }) => {
  await fixture(page); await login(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Salons', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Second page salon')).toBeVisible()
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await page.getByLabel('Find a salon').fill('sample')
  const request = page.waitForRequest(r => r.url().includes('/api/platform/salons?') && r.url().includes('search=sample'))
  await page.getByRole('button', { name: 'Search', exact: true }).click(); await request
  await expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByLabel('Find a salon')).toHaveValue('')
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Platform sign in' })).toBeVisible()
})

test('empty, loading and error states have recovery controls', async ({ page }) => {
  await fixture(page, { empty: true }); await login(page)
  await page.getByRole('navigation').getByRole('link', { name: 'Salons', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No salons found' })).toBeVisible()
  await page.getByRole('navigation').getByRole('link', { name: 'Automations', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No queue issues found' })).toBeVisible()
  await expect(page.getByText(/local preview was written/)).toBeVisible()
  await page.route('**/api/platform/health', async route => {
    await new Promise(resolve => setTimeout(resolve, 350))
    await route.fulfill({ status: 503, json: { title: 'Platform data is temporarily unavailable.' } })
  })
  await page.getByRole('navigation').getByRole('link', { name: 'System health', exact: true }).click()
  await expect(page.getByRole('status')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Platform data is temporarily unavailable.')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.evaluate(() => scrollTo(0, 0))
  await page.screenshot({ path: '.impeccable/review/platform-error-1440.png', fullPage: true })
})

test('login failure, rejected access and session expiry return safely to sign in', async ({ page }) => {
  await fixture(page)
  await page.goto('/admin/login')
  await page.route('**/api/auth/platform/login', route => route.fulfill({ status: 401, json: { title: 'Unable to sign in. Check your credentials and authenticator code, or try again later.' } }))
  await page.getByLabel('Email address').fill('operator@example.test')
  await page.getByLabel('Password', { exact: true }).fill('SyntheticOnly!2026')
  await page.getByLabel('Authenticator code', { exact: true }).fill('123456')
  await page.getByRole('button', { name: 'Sign in to platform' }).click()
  await expect(page.getByRole('alert')).toContainText('Unable to sign in.')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => scrollTo(0, 0))
  await page.screenshot({ path: '.impeccable/review/platform-login-390.png', fullPage: true })
  await page.unroute('**/api/auth/platform/login')
  await login(page)
  await page.route('**/api/platform/salons?*', route => route.fulfill({ status: 403, json: { title: 'Access denied.' } }))
  await page.getByRole('navigation').getByRole('link', { name: 'Salons', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Platform sign in' })).toBeVisible()
  await page.unroute('**/api/**')
  await fixture(page, { expired: true }); await login(page)
  await expect(page.getByRole('heading', { name: 'Platform sign in' })).toBeVisible({ timeout: 4000 })
})
