import { expect, test } from './fixtures'

const message = 'Best on a bigger screen'

for (const [name, viewport] of Object.entries({
  upright: { width: 360, height: 640 },
  sideways: { width: 844, height: 390 },
})) {
  test(`a phone held ${name} gets the bigger-screen message, and can play anyway`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: message })).toBeVisible()
    const folder = page.getByRole('button', { name: /open the weekly case folder/i })
    await expect(folder).toHaveCount(0)

    await page.getByRole('button', { name: 'Play anyway' }).click()
    await expect(folder).toBeVisible()
    // Asked once.
    await page.reload()
    await expect(folder).toBeVisible()
  })
}

test('tablets and computers never see it, nor does a game already running', async ({ page }) => {
  const folder = page.getByRole('button', { name: /open the weekly case folder/i })
  for (const viewport of [
    { width: 744, height: 1133 },
    { width: 1180, height: 820 },
    { width: 1366, height: 620 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(folder).toBeVisible()
  }
  // An on-screen keyboard can take half the height.
  await page.setViewportSize({ width: 1180, height: 400 })
  await expect(folder).toBeVisible()
  await expect(page.getByRole('heading', { name: message })).toHaveCount(0)
})
