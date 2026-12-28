// Moves the play-through tests share: using the computer the way a player does.
import type { Page } from '@playwright/test'
import { expect } from './fixtures'

/** Types `sql` into the Query Terminal, runs it and returns the results table. */
export async function runQuery(page: Page, sql: string) {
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
export async function openApp(page: Page, name: string) {
  const computer = page.getByRole('dialog', { name: 'Computer' })
  await computer.getByRole('button', { name: new RegExp(`^${name}\\. Enter`) }).dblclick()
  const app = page.getByRole('dialog', { name })
  await expect(app).toBeVisible()
  return app
}
