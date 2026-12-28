import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/** Playwright's `test`, with the browser's clock starting on the Monday morning case 1 comes out. */
export const test = base.extend({
  page: async ({ page }, run) => {
    await page.clock.install({ time: new Date(2027, 0, 4, 9, 0) })
    await run(page)
  },
})
