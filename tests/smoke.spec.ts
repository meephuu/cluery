import { expect, test } from '@playwright/test'

test('home page loads', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Cluery')
  await expect(page.getByRole('heading', { name: 'CLUERY' })).toBeVisible()
})
