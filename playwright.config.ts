import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // The production build, with the draft cases compiled in (CLUERY_DRAFTS, see
    // scripts/cases/vite-plugin.ts) so there is a case to play. A deploy builds without it.
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: { CLUERY_DRAFTS: '1' },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
