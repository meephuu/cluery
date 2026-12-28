import { expect, test } from './fixtures'

// Runs against the production build in the first case's week (tests/fixtures.ts).

test('the case folder opens and stays open, even through a trip to the computer', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  const folder = page.getByRole('region', { name: /case file/i })
  await expect(folder).toBeVisible()
  await expect(folder.getByText('The Canal Street Job').first()).toBeVisible()

  // Escape and clicking the desk leave it open.
  await page.keyboard.press('Escape')
  await page.mouse.click(800, 5)
  await expect(folder).toBeVisible()

  await page.getByRole('button', { name: 'Use the computer' }).click()
  const screen = page.getByRole('dialog', { name: 'Computer' })
  await expect(screen).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(screen).toBeHidden()
  await expect(folder).toBeVisible()
  await expect(page.getByRole('button', { name: /open the weekly case folder/i })).toBeHidden()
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
  // The directory lists the sample case's organisations.
  await expect(app.getByRole('tab', { name: /motor registry/i })).toBeVisible()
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

test('the notebook moves about on free desk and slides back off the computer', async ({ page }) => {
  await page.goto('/')
  // Named with its count once the case has loaded, which lays the desk out again.
  const notebook = page.getByRole('button', { name: 'Hints: 3 of 3 left' })
  await expect(notebook).toBeVisible()
  const start = (await notebook.boundingBox())!
  const centre = { x: start.x + start.width / 2, y: start.y + start.height / 2 }

  // Onto the computer: taken, so it slides back.
  await page.mouse.move(centre.x, centre.y)
  await page.mouse.down()
  await page.mouse.move(centre.x + 120, centre.y - 260, { steps: 8 })
  await page.mouse.up()
  await expect
    .poll(async () => Math.round((await notebook.boundingBox())!.y))
    .toBe(Math.round(start.y))

  // A little to the right, still on free desk: it stays there.
  await page.mouse.move(centre.x, centre.y)
  await page.mouse.down()
  await page.mouse.move(centre.x + 30, centre.y, { steps: 5 })
  await page.mouse.up()
  expect((await notebook.boundingBox())!.x).toBeGreaterThan(start.x + 15)

  // By keyboard: the arrow keys move it too.
  await notebook.focus()
  const before = (await notebook.boundingBox())!.x
  await page.keyboard.press('ArrowLeft')
  expect((await notebook.boundingBox())!.x).toBeLessThan(before)
})

test('the camera comes up close on the whole open case file, and back with Escape', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  const folder = page.getByRole('region', { name: /case file/i })
  // Clicking the open cover (here its spine, the part in view) reads the file.
  const cover = page.getByRole('button', { name: /read the case file up close/i })
  const before = (await folder.boundingBox())!

  await cover.getByText('read the file').click()
  await expect(page.getByRole('button', { name: /back to the desk/i })).toBeVisible()
  // The camera slides left: the folder moves right, and the open cover is now in the window.
  await expect.poll(async () => (await folder.boundingBox())!.x).toBeGreaterThan(before.x + 100)
  await expect.poll(async () => (await cover.boundingBox())!.x).toBeGreaterThanOrEqual(0)
  // Only the papers can be handled up close: the rest of the desk is out of reach.
  const computer = page.getByRole('button', { name: 'Use the computer' })
  expect(await computer.evaluate((el) => el.closest('[inert]') !== null)).toBe(true)

  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /back to the desk/i })).toBeHidden()
  await expect(cover).toBeFocused()
  await expect.poll(async () => (await folder.boundingBox())!.x).toBeCloseTo(before.x, 0)
})

test('"close the file" at the foot of the open cover shuts the case file', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  await page.getByRole('button', { name: /close the case file/i }).click()
  await expect(page.getByRole('button', { name: /open the case file again/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /back to the desk/i })).toBeHidden()
})

test('what the player picks while the case is still loading opens once it arrives', async ({
  page,
}) => {
  await page.route('**/cases/canal-street-job.json', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the computer' }).click()
  // The slow download, then the computer lighting up and the dive.
  await expect(page.getByRole('dialog', { name: 'Computer' })).toBeVisible({ timeout: 15_000 })

  await page.reload()
  await page.getByRole('button', { name: 'Open the weekly case folder', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Case file: The Canal Street Job' })).toBeVisible()
})

test('an object’s name shows in front of the desk while it is pointed at', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Hints: 3 of 3 left' })).toBeVisible()
  const memo = page.getByRole('button', { name: 'How to play' })
  await memo.hover()
  const tag = page.locator('[data-tag]')
  await expect(tag).toHaveText('How to play')
  // Not among the things on the desk: the computer, lying over the memo's edge, would cover it.
  await expect(page.locator('[data-scene] [data-tag]')).toHaveCount(0)
  await memo.click()
  await expect(tag).toHaveCount(0)
})
