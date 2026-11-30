import { expect, test } from '@playwright/test'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const previews = process.env.SMARTSALON_PREVIEW_DIR ?? path.resolve(process.cwd(), '../backend/SmartSalon.Api/.local/mail')
async function emailToken(email: string, route: string, after: number) {
  let token = ''
  await expect.poll(async () => {
    const files = await readdir(previews).catch(() => [] as string[])
    const recent = await Promise.all(files.filter(f => f.endsWith('.eml')).map(async file => ({ file, modified: (await stat(path.join(previews, file))).mtimeMs })))
    for (const file of recent.filter(f => f.modified >= after - 1000).sort((a, b) => b.modified - a.modified)) {
      const text = (await readFile(path.join(previews, file.file), 'utf8').catch(() => '')).replace(/=\r?\n/g, '').replace(/=3D/gi, '=')
      if (!text.toLowerCase().includes(email.toLowerCase())) continue
      const match = text.match(new RegExp(`/${route}#token=([A-F0-9]{64})`))
      if (match) { token = match[1]; return true }
    }
    return false
  }, { timeout: 20_000, message: 'A local preview email should be delivered' }).toBe(true)
  return token
}

test('an owner verifies email, invites a receptionist and the recipient recovers their password', async ({ page, browser }) => {
  test.setTimeout(90_000)
  const suffix = Date.now(), ownerEmail = `owner-${suffix}@browser.example`, staffEmail = `desk-${suffix}@browser.example`
  const password = 'BrowserOnly!2026', updated = 'UpdatedBrowser!2026', started = Date.now()
  await page.goto('/register')
  await page.getByLabel('Your full name').fill('Fictional Owner')
  await page.getByLabel('Salon name', { exact: true }).fill('Browser Test Salon')
  await page.getByLabel('Your booking address').fill(`browser-access-${suffix}`)
  await page.getByLabel('Email address').fill(ownerEmail)
  await page.getByLabel('South African mobile').fill('0821234567')
  await page.getByLabel('Create a password').fill(password)
  await page.getByRole('button', { name: 'Create salon workspace' }).click()
  await expect(page.getByRole('heading', { name: 'Verify your email.' })).toBeVisible()
  const verification = await emailToken(ownerEmail, 'verify-email', started)
  await page.goto(`/verify-email#token=${verification}`)
  await page.getByRole('button', { name: 'Verify my email' }).click()
  await expect(page.getByRole('heading', { name: 'Email verified.' })).toBeVisible()
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await page.getByLabel('Email address').fill(ownerEmail)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in to your salon' }).click()
  await expect(page.getByRole('heading', { name: /A good day starts here/ })).toBeVisible()
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Invite receptionist' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Fictional Receptionist')
  await page.getByRole('dialog').getByLabel('Invitation email').fill(staffEmail)
  await page.getByRole('button', { name: 'Send invitation' }).click()
  await expect(page.getByRole('status')).toHaveText(`Invitation queued for ${staffEmail}.`)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('cell', { name: staffEmail, exact: true })).toBeVisible()

  const invitation = await emailToken(staffEmail, 'accept-invitation', started)
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' }), recipient = await context.newPage()
  try {
    await recipient.goto(`/accept-invitation#token=${invitation}`)
    await expect(recipient.getByText('Browser Test Salon', { exact: true })).toBeVisible()
    await recipient.setViewportSize({ width: 390, height: 844 })
    await recipient.screenshot({ path: '.local/screenshots/invitation-mobile.png', fullPage: true })
    expect(await recipient.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await recipient.getByLabel('New password', { exact: true }).fill(password)
    await recipient.getByLabel('Confirm password').fill(password)
    await recipient.getByRole('button', { name: 'Accept invitation' }).click()
    await expect(recipient.getByRole('heading', { name: 'You’re part of the team.' })).toBeVisible()
    await recipient.getByRole('link', { name: 'Sign in', exact: true }).click()
    await recipient.getByLabel('Email address').fill(staffEmail)
    await recipient.getByLabel('Password', { exact: true }).fill(password)
    await recipient.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(recipient).toHaveURL(/\/app\/appointments/)
    await recipient.goto('/forgot-password')
    await recipient.getByLabel('Email address').fill(staffEmail)
    await recipient.getByRole('button', { name: 'Send reset link' }).click()
    await expect(recipient.getByRole('status')).toContainText('If this email is eligible')
    const reset = await emailToken(staffEmail, 'reset-password', started)
    await recipient.goto(`/reset-password#token=${reset}`)
    await recipient.getByLabel('New password', { exact: true }).fill(updated)
    await recipient.getByLabel('Confirm password').fill(updated)
    await recipient.getByRole('button', { name: 'Update password' }).click()
    await expect(recipient.getByRole('heading', { name: 'Your password is updated.' })).toBeVisible()
    await recipient.getByRole('link', { name: 'Sign in', exact: true }).click()
    await recipient.getByLabel('Email address').fill(staffEmail)
    await recipient.getByLabel('Password', { exact: true }).fill(updated)
    await recipient.getByRole('button', { name: 'Sign in to your salon' }).click()
    await expect(recipient).toHaveURL(/\/app\/appointments/)
  } finally { await context.close() }
  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: staffEmail })).toContainText('Active')
  await page.screenshot({ path: '.local/screenshots/team-accounts-desktop.png', fullPage: true })
})

test('recovery and invalid link screens fit desktop and phone layouts', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/forgot-password')
    await expect(page.getByRole('heading', { name: 'A fresh start.' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: `.local/screenshots/recovery-${width}.png`, fullPage: true })
    await page.goto('/reset-password')
    await expect(page.getByRole('alert')).toContainText('missing or invalid')
  }
})
