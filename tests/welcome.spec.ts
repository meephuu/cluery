import { expect, test } from './fixtures'

test.use({ newcomer: true })

test('a new player reads how to play first, and can pick it up again', async ({ page }) => {
  const memo = page.getByRole('dialog', { name: 'How to play' })
  const onDesk = page.getByRole('button', { name: 'How to play' })
  await page.goto('/')
  await expect(memo).toBeVisible()
  // Everything typed on it fits on the sheet.
  const overflow = () =>
    memo.locator(':scope > div').evaluate((el) => el.scrollHeight - el.clientHeight)
  expect(await overflow()).toBeLessThanOrEqual(0)

  // Reloaded before it is put down, it comes up again.
  await page.reload()
  await expect(memo).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(memo).toBeHidden()
  await expect(page.getByRole('button', { name: /open the weekly case folder/i })).toBeFocused()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Hints: 3 of 3 left' })).toBeVisible()
  await expect(memo).toBeHidden()
  await onDesk.click()
  await expect(memo).toBeVisible()
  await page.getByRole('button', { name: /put it down/i }).click()
  await expect(onDesk).toBeFocused()
})
