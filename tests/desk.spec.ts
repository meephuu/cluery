import { expect, test } from '@playwright/test'

// Runs against the production build, which leaves drafts out: there is no daily case, so the folder
// opens on "No case today".

test('the case folder opens and goes back with the put-down tab', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the daily case folder/i }).click()
  const folder = page.getByRole('dialog', { name: /case file/i })
  await expect(folder).toBeVisible()
  await expect(folder.getByRole('heading', { name: 'No case today' })).toBeVisible()

  await page.getByRole('button', { name: /put it down/i }).click()
  await expect(folder).toBeHidden()
  await expect(page.getByRole('button', { name: /open the daily case folder/i })).toBeVisible()
})

test('the camera dives into the computer and back out with Escape', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the computer' }).click()
  const screen = page.getByRole('dialog', { name: 'Computer' })
  await expect(screen).toBeVisible()
  await expect(screen.getByText('Good evening, Agent.')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(screen).toBeHidden()
  // The desk is back where it was: the computer button sits inside the window again.
  const box = await page.getByRole('button', { name: 'Use the computer' }).boundingBox()
  const viewport = page.viewportSize()
  expect(box && viewport && box.y >= 0 && box.y + box.height <= viewport.height).toBeTruthy()
})
