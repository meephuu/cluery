import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const box = (page: Page) => page.getByRole('dialog', { name: 'Case archive' })
const open = async (page: Page) => {
  await page.getByRole('button', { name: 'Look through the case archive' }).click()
  await expect(box(page)).toBeVisible()
}

/** Clicks a folder on its tab: of the ones further back, that is all there is to see. */
const pull = async (page: Page, number: string) => {
  const tab = await box(page).getByText(number, { exact: true }).boundingBox()
  if (!tab) throw new Error(`${number} is not in sight`)
  await page.mouse.click(tab.x + tab.width / 2, tab.y + tab.height / 3)
}

test('any launch case can be taken out of the archive, and each keeps its progress', async ({
  page,
}) => {
  await page.goto('/')
  // This week's case is opened, then left for another.
  await expect(page.getByRole('button', { name: 'Hints: 3 of 3 left' })).toBeVisible()
  await page.getByRole('button', { name: /open the weekly case folder/i }).click()
  await expect(page.getByRole('region', { name: /case file/i })).toBeVisible()

  await open(page)
  const status = box(page).getByRole('status')
  await expect(status).toHaveText('Case #004: The Canal Street Job. Open. 1 of 8.')
  await expect(box(page).getByText('On your desk now')).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText('Case #001: The Coat on Hook 118. Not opened. 2 of 8.')
  // A click on a folder further back pulls that one up.
  await expect(async () => {
    await pull(page, 'Case #008')
    await expect(status).toContainText('8 of 8', { timeout: 500 })
  }).toPass()
  await box(page).getByRole('button', { name: 'Put it on the desk' }).click()

  const archived = page.getByRole('button', {
    name: 'Open the archive case folder: The Last Metro',
  })
  await expect(archived).toBeVisible()
  await expect(box(page)).toBeHidden()
  // It is still there after a reload.
  await page.reload()
  await archived.click()
  await expect(page.getByRole('region', { name: /case file/i })).toBeVisible()

  // Back to this week's case, as it was left.
  await open(page)
  await page.keyboard.press('Home')
  await expect(status).toHaveText('Case #004: The Canal Street Job. Open. 1 of 8.')
  await page.keyboard.press('Enter')
  await expect(box(page)).toBeHidden()
  await expect(page.getByRole('region', { name: /case file/i })).toContainText(
    'The Canal Street Job',
  )
})

test('the wheel goes through the archive, and Escape puts the box back', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Hints: 3 of 3 left' })).toBeVisible()
  await open(page)
  await box(page).getByRole('heading', { name: 'The Canal Street Job' }).hover()
  await page.mouse.wheel(0, 100)
  const status = box(page).getByRole('status')
  await expect(status).toContainText('2 of 8')
  await page.keyboard.press('Escape')
  await expect(box(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Look through the case archive' })).toBeFocused()
})

test.describe('before the first week', () => {
  test.use({ today: new Date(2026, 11, 10, 9, 0) })

  test('the launch cases can already be played', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(/no case on file this week/i)).toBeVisible()
    await open(page)
    await box(page).getByRole('button', { name: 'Put it on the desk' }).click()
    await expect(
      page.getByRole('button', { name: 'Open the archive case folder: The Coat on Hook 118' }),
    ).toBeVisible()
  })
})
