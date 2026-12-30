import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { openApp, runQuery } from './play'

// Leaves The Canal Street Job halfway and comes back to it; solves it, comes back again and starts it over.

/** Writes a name on the case report and signs it. */
async function fileReport(page: Page, name: string) {
  await page.getByRole('button', { name: 'Write the case report' }).click()
  const report = page.getByRole('dialog', { name: 'Case report' })
  await report.getByRole('textbox').fill(name)
  await report.getByRole('button', { name: /sign here/i }).click()
  return report.getByRole('status')
}

test('a case is where the player left it after a reload', async ({ page }) => {
  test.slow()
  const folder = page.getByRole('region', { name: /case file/i })
  const useComputer = async () => {
    await page.getByRole('button', { name: 'Use the computer' }).click()
    await expect(page.getByRole('dialog', { name: 'Computer' })).toBeVisible()
  }
  const report = page.getByRole('dialog', { name: 'Case report' })

  // Halfway: a table received, a warrant won, a query in the editor, a paper moved, a wrong report.
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  const card = folder.getByRole('region', { name: /^Case card/ })
  await card.focus()
  for (let i = 0; i < 3; i++) await card.press('ArrowDown')
  await useComputer()
  let records = await openApp(page, 'Records Request')
  await records.getByRole('tab', { name: /motor registry/i }).click()
  await records.getByRole('button', { name: 'Request vehicles' }).click()
  await expect(records.getByRole('tabpanel').getByText(/received · \d+ rows/i)).toBeVisible({
    timeout: 15_000,
  })
  await records.getByRole('tab', { name: /quickline/i }).click()
  await records.getByRole('button', { name: /apply for a warrant/i }).click()
  const application = page.getByRole('dialog', { name: 'Warrant application' })
  await application.getByRole('textbox').fill('ASH-7302')
  await application.getByRole('button', { name: 'Submit to the court' }).click()
  const warrant = page.getByRole('dialog', { name: 'Warrant granted' })
  await warrant.getByRole('button', { name: 'File it with the case' }).click()
  await openApp(page, 'Query Terminal')
  await expect(
    (await runQuery(page, 'SELECT count(*) AS n FROM vehicles')).getByRole('row'),
  ).toHaveCount(2)
  await page.getByRole('button', { name: /put it down/i }).click()
  await expect(await fileReport(page, 'Nobody Atall')).toHaveText(/returned/i)
  const cardAt = await card.boundingBox()

  await page.reload()

  // The desk as it was: the folder open, the paper where it lay, the warrant in the file.
  await expect(folder).toBeVisible()
  await expect(page.getByRole('button', { name: /open the weekly case folder/i })).toBeHidden()
  await expect(folder.getByRole('region', { name: /^Search warrant/ })).toBeVisible()
  const cardNow = await card.boundingBox()
  expect(Math.abs(cardNow!.y - cardAt!.y)).toBeLessThan(2)
  await page.getByRole('button', { name: 'Write the case report' }).click()
  await expect(report.getByRole('textbox')).toHaveValue('Nobody Atall')
  await page.getByRole('button', { name: /put it down/i }).click()

  // The computer: windows and query as they were, the tables loaded again, the warrant filed once.
  await useComputer()
  const terminal = page.getByRole('dialog', { name: 'Query Terminal' })
  await expect(terminal.getByRole('textbox', { name: 'SQL query' })).toContainText(
    'SELECT count(*) AS n FROM vehicles',
  )
  const both = await runQuery(
    page,
    'SELECT (SELECT count(*) FROM warrants) AS warrants, (SELECT count(*) > 0 FROM vehicles) AS cars',
  )
  await expect(both.getByRole('row').nth(1).getByRole('cell')).toHaveText(['1', '1'])
  records = await openApp(page, 'Records Request')
  await records.getByRole('tab', { name: /quickline/i }).click()
  await expect(records.getByRole('button', { name: 'Request rentals' })).toBeVisible()
})

test('a solved case stays closed after a reload, and can be started over', async ({ page }) => {
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()

  // Left before the chief's memo comes in: the case is closed all the same.
  await expect(await fileReport(page, 'Corin Ashdown')).toHaveText(/Accepted/)
  await page.reload()
  await expect(page.getByTestId('closed-stamp')).toBeVisible()
  const memo = page.getByRole('dialog', { name: 'Case closed' })
  await expect(memo).toBeHidden()
  await page.getByRole('button', { name: 'Read the chief’s memo' }).click()
  await expect(memo).toContainText(/Time on the case\d+/)
  await page.getByRole('button', { name: /put it down/i }).click()

  // Starting over asks first, then clears the desk for good.
  await page.getByRole('button', { name: /open the case file again/i }).click()
  const startOver = page.getByRole('button', { name: /start the case over/i })
  const alert = page.getByRole('alertdialog', { name: 'Start this case over?' })
  await startOver.click()
  await expect(alert.getByRole('button', { name: 'Keep it' })).toBeFocused()
  // In the middle of the screen.
  const view = page.viewportSize()!
  await expect(async () => {
    const at = (await alert.boundingBox())!
    expect(Math.abs(at.x + at.width / 2 - view.width / 2)).toBeLessThan(2)
    expect(Math.abs(at.y + at.height / 2 - view.height / 2)).toBeLessThan(2)
  }).toPass()
  // Escape, a click beside it and "Keep it" all leave the case alone.
  await page.keyboard.press('Escape')
  await expect(alert).toBeHidden()
  await expect(startOver).toBeFocused()
  await startOver.click()
  await page.mouse.click(20, view.height / 2)
  await expect(alert).toBeHidden()
  await startOver.click()
  await alert.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByTestId('closed-stamp')).toBeVisible()
  await page.getByRole('button', { name: /start the case over/i }).click()
  await page.getByRole('button', { name: 'Start over', exact: true }).click()
  const fresh = page.getByRole('button', { name: /open the weekly case folder/i })
  await expect(fresh).toBeFocused()
  await page.reload()
  await expect(fresh).toBeVisible()
  await expect(page.getByTestId('closed-stamp')).toBeHidden()
})
