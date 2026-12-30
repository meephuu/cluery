import { expect, test } from './fixtures'

// Gives up on The Canal Street Job, reads how it was solved, comes back to it and starts it over.

test('a player can give up on a case and read how it was solved', async ({ page }) => {
  test.slow()
  const asked: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('/solution.txt')) asked.push(r.url())
  })
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  await page.getByRole('button', { name: 'Write the case report' }).click()
  const report = page.getByRole('dialog', { name: 'Case report' })
  await report.getByRole('button', { name: 'I can’t solve this one' }).click()
  const alert = page.getByRole('alertdialog', { name: 'Give up on this case?' })
  await alert.getByRole('button', { name: 'Give up' }).click()

  // The folder is stamped and the chief's memo leads to the solution, which is only fetched now.
  await expect(page.getByTestId('closed-stamp')).toHaveText('Unsolved', { timeout: 10_000 })
  const memo = page.getByRole('dialog', { name: 'Case unsolved' })
  await expect(memo).toBeVisible({ timeout: 10_000 })
  expect(asked).toEqual([])
  await memo.getByRole('button', { name: 'Read how it was solved' }).click()
  const solution = page.getByRole('dialog', { name: 'How it was solved' })
  await expect(solution.getByText('ASH-7302', { exact: true })).toBeVisible()
  expect(asked).toHaveLength(1)
  await page.keyboard.press('ArrowRight')
  await expect(solution.getByText('Corin Ashdown')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(solution.getByRole('heading', { name: 'The whole story' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(solution).toBeHidden()

  // Coming back: still unsolved, with the solution in the file.
  await page.reload()
  await page.getByRole('button', { name: /open the case file again/i }).click()
  const folder = page.getByRole('region', { name: /case file/i })
  const slip = folder.getByRole('region', { name: /^How it was solved/ })
  await slip.getByRole('button', { name: 'Read how it was solved' }).click()
  await expect(solution).toBeVisible()
  await page.keyboard.press('Escape')

  // Started over, there is nothing to read again.
  await page.getByRole('button', { name: /start the case over/i }).click()
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  await expect(folder).toBeVisible()
  await expect(slip).toHaveCount(0)
})
