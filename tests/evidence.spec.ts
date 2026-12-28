import { expect, test } from './fixtures'

test('a photo turns over to the note on its back, and back again', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Hints: 3 of 3 left' })).toBeVisible()
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  const photo = page.locator('section[aria-label^="Photo:"]')
  await photo.focus()
  await page.keyboard.press('Enter')

  const picture = photo.getByRole('img')
  const signature = photo.getByText('R. Adeyemi')
  await expect(picture).toBeVisible()
  // The picture itself loads.
  await expect
    .poll(() => picture.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await expect(signature).toBeHidden()

  await photo.getByRole('button', { name: 'Turn it over: read the back' }).click()
  await expect(signature).toBeVisible()
  await expect(photo.locator('img')).toBeHidden()
  await photo.getByRole('button', { name: 'Turn it back over' }).click()
  await expect(picture).toBeVisible()
  await expect(signature).toBeHidden()
})
