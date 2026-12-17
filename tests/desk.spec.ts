import { expect, test } from '@playwright/test'

// Runs against the production build, which leaves drafts out: there is no daily case, so the folder
// opens on "No case today".

test('the case folder opens and stays open, even through a trip to the computer', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the daily case folder/i }).click()
  const folder = page.getByRole('region', { name: /case file/i })
  await expect(folder).toBeVisible()
  await expect(folder.getByRole('heading', { name: 'No case today' })).toBeVisible()

  // Escape and clicking the desk leave it open.
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 5)
  await expect(folder).toBeVisible()

  await page.getByRole('button', { name: 'Use the computer' }).click()
  const screen = page.getByRole('dialog', { name: 'Computer' })
  await expect(screen).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(screen).toBeHidden()
  await expect(folder).toBeVisible()
  await expect(page.getByRole('button', { name: /open the daily case folder/i })).toBeHidden()
})

test('the camera dives into the computer and back out with Escape', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the computer' }).click()
  const screen = page.getByRole('dialog', { name: 'Computer' })
  await expect(screen).toBeVisible()
  // The bureau desktop: an app opens in a window, and Esc closes the window before the computer.
  await expect(screen.getByRole('button', { name: /^Records Request/ })).toBeFocused()
  await page.keyboard.press('Enter')
  const app = page.getByRole('dialog', { name: 'Records Request' })
  await expect(app.getByText('Records Request is coming online.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(app).toBeHidden()
  await expect(screen).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(screen).toBeHidden()
  // The desk is back where it was: the computer button sits inside the window again.
  // Polled: the camera takes a moment to pull back out.
  const viewport = page.viewportSize()!
  await expect
    .poll(async () => {
      const box = await page.getByRole('button', { name: 'Use the computer' }).boundingBox()
      return !!box && box.y >= 0 && box.y + box.height <= viewport.height
    })
    .toBe(true)
})
