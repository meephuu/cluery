import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/**
 * Playwright's `test`, with the browser's clock starting at `today`: by default the Monday morning case 1
 * comes out. Another case's week: `test.use({ today: new Date(2027, 0, 11, 9, 0) })`.
 */
export const test = base.extend<{ today: Date }>({
  today: [new Date(2027, 0, 4, 9, 0), { option: true }],
  page: async ({ page, today }, run) => {
    await page.clock.install({ time: today })
    await run(page)
  },
})
