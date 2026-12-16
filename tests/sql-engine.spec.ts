import { expect, test } from '@playwright/test'

// Checks the real Web Worker + WASM path in the production build.
test('SQL engine runs in the browser', async ({ page }) => {
  await page.goto('/?debug')
  await page.waitForFunction(() => window.__cluery !== undefined)

  const result = await page.evaluate(async () => {
    const { createSqlClient, SqlError } = window.__cluery!.sql
    const client = createSqlClient()
    try {
      await client.runScript(`
        CREATE TABLE suspects (name TEXT, plate TEXT);
        INSERT INTO suspects VALUES ('Arthur Penn', 'ASH-4471'), ('Vera Lisle', 'ASH-1180');
      `)
      const found = await client.query("SELECT name FROM suspects WHERE plate LIKE '%4471'")
      let error = ''
      try {
        await client.query('SELECT plate_no FROM suspects')
      } catch (e) {
        error = e instanceof SqlError ? `${e.kind}: ${e.message}` : String(e)
      }
      let timeout = ''
      try {
        await client.query(
          'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT COUNT(*) FROM n',
          { timeoutMs: 500 },
        )
      } catch (e) {
        timeout = e instanceof SqlError ? e.kind : String(e)
      }
      const afterTimeout = await client.query('SELECT COUNT(*) FROM suspects')
      return {
        rows: found.results[0].rows,
        error,
        timeout,
        afterTimeout: afterTimeout.results[0].rows,
      }
    } finally {
      client.dispose()
    }
  })

  expect(result.rows).toEqual([['Arthur Penn']])
  expect(result.error).toBe('sql: no such column: plate_no')
  expect(result.timeout).toBe('timeout')
  expect(result.afterTimeout).toEqual([[2]])
})
