import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/**
 * Playwright's `test`, with the browser's clock starting at `today`: by default the Monday morning case 1
 * comes out. Another case's week: `test.use({ today: new Date(2027, 0, 11, 9, 0) })`. Only the date moves:
 * Playwright's own fake clock also replaces the timers, which holds up animations for seconds after a reload.
 */
export const test = base.extend<{ today: Date }>({
  today: [new Date(2027, 0, 4, 9, 0), { option: true }],
  page: async ({ page, today }, run) => {
    await page.addInitScript((ahead) => {
      const Real = Date
      window.Date = class extends Real {
        constructor(...args: unknown[]) {
          super(...((args.length ? args : [Real.now() + ahead]) as [number]))
        }
        static now = () => Real.now() + ahead
      } as DateConstructor
    }, today.getTime() - Date.now())
    await run(page)
  },
})
