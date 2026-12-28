import { expect, test } from './fixtures'
import { openApp, runQuery } from './play'

test('the notebook gives the hints one page at a time and remembers them', async ({ page }) => {
  await page.goto('/')
  const pad = page.getByRole('button', { name: /^Hints/ })
  const held = page.getByRole('dialog', { name: 'Hints' })

  // Nothing to give hints on yet.
  await pad.click()
  await expect(held).toContainText('Open the case file first.')
  await page.keyboard.press('Escape')
  await expect(held).toBeHidden()

  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  await expect(pad).toHaveAccessibleName('Hints: 3 of 3 left')
  await pad.click()
  await expect(held.getByRole('heading', { name: 'Hint 1 of 3' })).toBeVisible()
  await held.getByRole('button', { name: /hint 2/ }).click()
  await expect(held.getByRole('heading', { name: 'Hint 2 of 3' })).toBeVisible()
  await page.getByRole('button', { name: /put it down/i }).click()
  await expect(pad).toHaveAccessibleName('Hints: 1 of 3 left')

  await page.reload()
  await expect(pad).toHaveAccessibleName('Hints: 1 of 3 left')
  await pad.click()
  await expect(held.getByRole('heading', { name: 'Hint 2 of 3' })).toBeVisible()
})

test('the coffee rises with the evidence the case needs', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  const mug = page.getByRole('img', { name: /^Coffee mug/ })
  const coffee = page.getByTestId('coffee')
  await expect(mug).toHaveAccessibleName(/, 0% full/)
  // The first of its pictures: a puddle.
  await expect(coffee).toHaveCSS('background-position', '0% 0%')

  await page.getByRole('button', { name: 'Use the computer' }).click()
  const records = await openApp(page, 'Records Request')
  await records.getByRole('tab', { name: /motor registry/i }).click()
  await records.getByRole('button', { name: 'Request vehicles' }).click()
  await expect(records.getByRole('tabpanel').getByText(/received · \d+ rows/i)).toBeVisible({
    timeout: 15_000,
  })
  // The culprit's name alone fills nothing while the warrant is still to be won.
  await openApp(page, 'Query Terminal')
  await runQuery(page, "SELECT 'Corin Ashdown' AS name")
  await page.getByRole('button', { name: /put it down/i }).click()

  await expect(mug).toHaveAccessibleName(/, 27% full/)
  // The seventh: it covers most of the floor.
  await expect(coffee).toHaveCSS('background-position', /^66\.6\d*% 33\.3\d*%$/, { timeout: 8000 })
  // Pointed at, it says so in numbers.
  const tag = page.locator('[data-tag]')
  await mug.hover()
  await expect(tag).toHaveText('Case progress · 27%')
  await page.mouse.move(5, 400)
  await expect(tag).toHaveCount(0)
})
