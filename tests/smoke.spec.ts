import { expect, test } from '@playwright/test'

test('home page loads the desk', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Cluery')
  await expect(page.getByRole('button', { name: 'Use the computer' })).toBeVisible()
})
