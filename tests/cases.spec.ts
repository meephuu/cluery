import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import { expect, test } from './fixtures'
import { openApp, runQuery } from './play'

// Plays every scheduled case but the first (canal-street-job.spec.ts plays that one) in its own week, from the folder to the CLOSED stamp, with the reference
// queries in solution.sql and the answers in solution.md. A new case is covered as soon as it has a date.

interface CaseYaml {
  title: string
  objectives: { id: string; unlocks?: string[] }[]
  sources: { id: string; name: string; tables: string[]; requires_warrant?: boolean }[]
}

const casesDir = path.resolve('cases')
const read = (folder: string, file: string) =>
  readFileSync(path.join(casesDir, folder, file), 'utf8').replace(/\r\n/g, '\n')

/** The plain answers by objective: the first one where several are accepted. */
function answersOf(folder: string): Record<string, string> {
  const frontMatter = read(folder, 'solution.md').split(/^---$/m)[1]
  const { answers } = parse(frontMatter) as { answers: Record<string, unknown> }
  return Object.fromEntries(
    Object.entries(answers).map(([id, answer]) => [id, String([answer].flat()[0])]),
  )
}

function queriesOf(folder: string): Record<string, string> {
  const [, ...blocks] = read(folder, 'solution.sql').split(/^-- objective: /m)
  return Object.fromEntries(
    blocks.map((block) => {
      const end = block.indexOf('\n')
      return [block.slice(0, end).trim(), block.slice(end + 1).trim()]
    }),
  )
}

const scheduled = readdirSync(casesDir).filter(
  (folder) => /^\d{4}-\d{2}-\d{2}-/.test(folder) && !folder.endsWith('-canal-street-job'),
)

for (const folder of scheduled) {
  const meta = parse(read(folder, 'case.yaml')) as CaseYaml
  const answers = answersOf(folder)
  const queries = queriesOf(folder)
  const [year, month, day] = folder.split('-').map(Number)

  test.describe(meta.title, () => {
    test.use({ today: new Date(year, month - 1, day, 9, 0) })

    test('can be played start to finish', async ({ page }) => {
      test.slow()
      await page.goto('/')
      await page.getByRole('button', { name: `Open the weekly case folder: ${meta.title}` }).click()
      await expect(page.getByRole('region', { name: `Case file: ${meta.title}` })).toBeVisible()
      await page.getByRole('button', { name: 'Use the computer' }).click()
      await expect(page.getByRole('dialog', { name: 'Computer' })).toBeVisible()

      const request = async (source: CaseYaml['sources'][number]) => {
        const records = await openApp(page, 'Records Request')
        await records.getByRole('tab', { name: source.name }).click()
        for (const [i, table] of source.tables.entries()) {
          await records.getByRole('button', { name: `Request ${table}`, exact: true }).click()
          await expect(
            records.getByRole('tabpanel').getByText(/received · \d+ rows?/i),
          ).toHaveCount(i + 1, { timeout: 15_000 })
        }
      }
      const solve = async (id: string) => {
        await openApp(page, 'Query Terminal')
        const results = await runQuery(page, queries[id])
        await expect(results.getByRole('cell', { name: answers[id], exact: true })).toBeVisible()
        await expect(results.getByRole('row')).toHaveCount(2) // the header and the answer
      }

      for (const source of meta.sources) if (!source.requires_warrant) await request(source)

      // Each checkpoint wins the warrant for the sources it unlocks.
      for (const objective of meta.objectives.filter((o) => o.id !== 'main')) {
        await solve(objective.id)
        const unlocked = meta.sources.filter((s) => objective.unlocks?.includes(s.id))
        const records = await openApp(page, 'Records Request')
        await records.getByRole('tab', { name: unlocked[0].name }).click()
        await records.getByRole('button', { name: /apply for a warrant/i }).click()
        const application = page.getByRole('dialog', { name: 'Warrant application' })
        await application.getByRole('textbox').fill(answers[objective.id])
        await application.getByRole('button', { name: 'Submit to the court' }).click()
        const warrant = page.getByRole('dialog', { name: 'Warrant granted' })
        await warrant.getByRole('button', { name: 'File it with the case' }).click()
        await expect(warrant).toBeHidden()
        for (const source of unlocked) await request(source)
      }

      await solve('main')
      await page.getByRole('button', { name: /put it down/i }).click()
      // The answer found: the coffee is up to the rim.
      await expect(page.getByRole('img', { name: /^Coffee mug, 100% full/ })).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'Computer' })).toBeHidden()
      await page.getByRole('button', { name: 'Write the case report' }).click()
      const report = page.getByRole('dialog', { name: 'Case report' })
      await report.getByRole('textbox').fill(answers.main)
      await report.getByRole('button', { name: /sign here/i }).click()
      await expect(page.getByTestId('closed-stamp')).toBeVisible({ timeout: 15_000 })
    })
  })
}
