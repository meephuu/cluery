import { expect, type Page, test } from '@playwright/test'

// Plays the sample case, cases/draft-canal-street-job, start to finish through the real UI, the way a
// player does. The e2e build compiles drafts in (playwright.config.ts) and, with no case scheduled,
// the desk falls back to the first draft: this one.

/** Types `sql` into the Query Terminal, runs it and returns the results table. */
async function runQuery(page: Page, sql: string) {
  const terminal = page.getByRole('dialog', { name: 'Query Terminal' })
  const editor = terminal.getByRole('textbox', { name: 'SQL query' })
  await editor.click()
  await editor.press('ControlOrMeta+a')
  await editor.press('Delete')
  await editor.fill(sql)
  await terminal.getByRole('button', { name: 'Run query' }).click()
  return terminal.getByRole('table', { name: 'Query results' })
}

/** Opens an app from the bureau desktop, or brings its window to the front. */
async function openApp(page: Page, name: string) {
  const computer = page.getByRole('dialog', { name: 'Computer' })
  await computer.getByRole('button', { name: new RegExp(`^${name}\\. Enter`) }).dblclick()
  const app = page.getByRole('dialog', { name })
  await expect(app).toBeVisible()
  return app
}

test('the Canal Street Job can be played start to finish', async ({ page }) => {
  // Hologram boot, camera dive, warrant filing and the chief's closing beat all take a moment.
  test.slow()
  await page.goto('/')

  // 1. The case folder: read the briefing.
  await page.getByRole('button', { name: /open the daily case folder/i }).click()
  const folder = page.getByRole('region', { name: /case file/i })
  await expect(folder).toBeVisible()
  await expect(folder.getByText('The Canal Street Job').first()).toBeVisible()

  // An evidence bag pokes out from under the briefing: pick it up and turn it over to read the tag.
  const bag = folder.getByRole('region', { name: /^Evidence bag: Scrap of yellow vinyl sticker/ })
  await bag.click({ position: { x: 40, y: 200 } })
  await bag.getByRole('button', { name: 'Turn it over: read the tag' }).click()
  await expect(bag.getByText('PC Owen Brack')).toBeVisible()

  // 2. The computer: the hologram boots and the camera dives in (about 1.2 s).
  await page.getByRole('button', { name: 'Use the computer' }).click()
  await expect(page.getByRole('dialog', { name: 'Computer' })).toBeVisible()

  // 3. Records Request: the Motor Registry is open to any agent.
  let records = await openApp(page, 'Records Request')
  await records.getByRole('tab', { name: /motor registry/i }).click()
  await records.getByRole('button', { name: 'Request vehicles' }).click()
  await expect(records.getByRole('tabpanel').getByText(/received · \d+ rows/i)).toBeVisible()

  // 4. Query Terminal: green, a van, ASH-7..2, a Quickline sticker.
  await openApp(page, 'Query Terminal')
  const plates = await runQuery(
    page,
    `SELECT plate FROM vehicles
WHERE colour = 'green' AND body = 'van' AND plate LIKE 'ASH-7%2'
  AND owner = 'Quickline Van Hire'`,
  )
  await expect(plates.getByRole('cell', { name: 'ASH-7302' })).toBeVisible()
  await expect(plates.getByRole('row')).toHaveCount(2) // the header and one plate

  // 5. Quickline's records take a warrant: apply with the plate, then file the warrant.
  records = await openApp(page, 'Records Request')
  await records.getByRole('tab', { name: /quickline/i }).click()
  await records.getByRole('button', { name: /apply for a warrant/i }).click()
  const application = page.getByRole('dialog', { name: 'Warrant application' })
  await application.getByRole('textbox').fill('ASH-7302')
  await application.getByRole('button', { name: 'Submit to the court' }).click()
  const warrant = page.getByRole('dialog', { name: 'Warrant granted' })
  await expect(warrant).toBeVisible()
  await warrant.getByRole('button', { name: 'File it with the case' }).click()
  await expect(warrant).toBeHidden()

  // 6. The rentals, unsealed: who had the van out at 23:52?
  await records.getByRole('button', { name: 'Request rentals' }).click()
  await expect(records.getByRole('tabpanel').getByText(/received · \d+ rows?/i)).toBeVisible()
  await openApp(page, 'Query Terminal')
  const hirers = await runQuery(
    page,
    `SELECT customer_name FROM rentals
WHERE plate = 'ASH-7302'
  AND out_at <= '2027-01-03 23:52:00'
  AND returned_at >= '2027-01-03 23:52:00'`,
  )
  await expect(hirers.getByRole('cell', { name: 'Corin Ashdown' })).toBeVisible()
  await expect(hirers.getByRole('row')).toHaveCount(2)

  // Back to the desk.
  await page.getByRole('button', { name: /put it down/i }).click()
  await expect(page.getByRole('dialog', { name: 'Computer' })).toBeHidden()

  // 7. The pen: write the name on Form BBI-7 and sign it.
  await page.getByRole('button', { name: 'Write the case report' }).click()
  const report = page.getByRole('dialog', { name: 'Case report' })
  await expect(report).toBeVisible()
  await report.getByRole('textbox').fill('Corin Ashdown')
  await report.getByRole('button', { name: /sign here/i }).click()

  // 8. The chief accepts it, the folder is stamped CLOSED and the memo comes in.
  await expect(report.getByRole('status')).toHaveText(/Accepted\. The chief signed it off\./)
  await expect(page.getByTestId('closed-stamp')).toBeVisible({ timeout: 10_000 })
  const memo = page.getByRole('dialog', { name: 'Case closed' })
  await expect(memo).toBeVisible({ timeout: 10_000 })
  await expect(memo.getByText(/The file on The Canal Street Job is closed/)).toBeVisible()

  // The shut folder hides what is in it: the evidence bag, which hung out past its edge, is tucked in.
  const file = (await folder.boundingBox())!
  const bagInside = async () => {
    const b = (await page.locator('[aria-label^="Evidence bag:"]').boundingBox())!
    return (
      b.x >= file.x &&
      b.y >= file.y &&
      b.x + b.width <= file.x + file.width &&
      b.y + b.height <= file.y + file.height
    )
  }
  await expect.poll(bagInside).toBe(true)
})
