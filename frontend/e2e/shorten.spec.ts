/**
 * End-to-end: shorten a URL in the UI, follow it, see the click, delete it.
 */
import { expect, test } from '@playwright/test'

test('a link can be created, followed, counted and deleted', async ({ page, request }) => {
  const alias = `e2e-${Date.now().toString(36)}`
  const target = `https://example.com/${alias}`

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Shorten a link' })).toBeVisible()

  await page.getByLabel('Long URL').fill(target)
  await page.getByLabel(/custom alias/i).fill(alias)
  await page.getByRole('button', { name: 'Shorten link' }).click()

  const shortLink = page.getByRole('link', { name: new RegExp(`/${alias}$`) })
  await expect(shortLink).toBeVisible()
  const shortUrl = await shortLink.getAttribute('href')
  expect(shortUrl).toBeTruthy()

  const redirect = await request.get(shortUrl!, { maxRedirects: 0 })
  expect(redirect.status()).toBe(302)
  expect(redirect.headers()['location']).toBe(target)

  await page.reload()
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('link', { name: alias, exact: true }) })
  await expect(row.getByRole('cell').nth(2)).toHaveText('1')

  await row.getByRole('button', { name: `Delete ${alias}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete link' }).click()
  await expect(page.getByText('Link deleted.')).toBeVisible()
  await expect(page.getByRole('link', { name: alias, exact: true })).toHaveCount(0)

  expect((await request.get(shortUrl!, { maxRedirects: 0 })).status()).toBe(404)
})
