import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { useInvestigation, type Investigation } from '../investigation/investigation'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import { hashAnswer } from '../lib/answers'
import type { SqlClient } from '../sql'
import { useDesktop, type DesktopState } from './desktopState'
import { RecordsRequest } from './RecordsRequest'

let bundle: CaseBundle

beforeAll(async () => {
  bundle = {
    formatVersion: CASE_FORMAT_VERSION,
    id: 'test-case',
    number: 1,
    date: null,
    title: 'Test Case',
    difficulty: 1,
    concepts: ['select'],
    tagline: '',
    briefing: '',
    evidence: [],
    keyTables: [],
    hints: [],
    objectives: [
      {
        id: 'plate',
        prompt: 'What is the getaway van’s plate number?',
        accept: 'plate',
        answerHashes: [await hashAnswer('test-case', 'plate', 'ASH7302')],
        unlocks: ['quickline'],
      },
      { id: 'main', prompt: 'Who?', accept: 'name', answerHashes: [], unlocks: [] },
    ],
    sources: [
      {
        id: 'quickline',
        name: 'Quickline Van Hire',
        blurb: 'Rental records. It takes a warrant.',
        requiresWarrant: true,
        onFile: false,
        tables: [{ name: 'rentals', sql: 'CREATE TABLE rentals (plate TEXT);' }],
      },
    ],
  }
})

const db: SqlClient = {
  runScript: () => Promise.resolve(),
  schema: () => Promise.resolve([{ name: 'rentals', rowCount: 2, columns: [] }]),
  query: () =>
    Promise.resolve({
      results: [{ sql: '', columns: [], rows: [], rowCount: 0, truncated: false, rowsModified: 0 }],
      durationMs: 0,
    }),
  restore: () => Promise.resolve(),
  reset: () => Promise.resolve(),
  dispose: () => {},
}

function setup() {
  const seen: { desktop?: DesktopState; investigation?: Investigation } = {}
  function Harness() {
    const desktop = useDesktop()
    seen.desktop = desktop
    seen.investigation = useInvestigation()
    return <RecordsRequest live state={desktop} />
  }
  render(
    <InvestigationProvider bundle={bundle} filingMs={0} createClient={() => db}>
      <Harness />
    </InvestigationProvider>,
  )
  return { user: userEvent.setup(), seen }
}

const panel = () => screen.getByRole('tabpanel')
const application = () => screen.getByRole('dialog', { name: 'Warrant application' })
const grounds = () => within(application()).getByRole('textbox')
const submit = () => within(application()).getByRole('button', { name: 'Submit to the court' })

describe('WarrantApplication', () => {
  it('opens from a sealed source, with the checkpoint question as its grounds', async () => {
    const { user } = setup()
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    expect(within(application()).getByText('What is the getaway van’s plate number?')).toBeVisible()
    expect(within(application()).getByText('Judge Honora Steele')).toBeVisible()
    expect(within(application()).getByText('rentals')).toBeVisible()
    expect(grounds()).toHaveFocus()
  })

  it('stamps a wrong answer DENIED, counts it, and keeps the records sealed', async () => {
    const { user, seen } = setup()
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    await user.type(grounds(), 'ASH-7182')
    await user.click(submit())
    expect(await within(application()).findByText(/The court needs better grounds/)).toBeVisible()
    expect(seen.investigation?.checkpoints.plate).toMatchObject({ status: 'denied', wrong: 1 })
    expect(seen.investigation?.isLocked(bundle.sources[0]!)).toBe(true)
  })

  it("doesn't count an answer the court can't read", async () => {
    const { user, seen } = setup()
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    await user.type(grounds(), '---')
    await user.keyboard('{Enter}')
    expect(await within(application()).findByText(/write the plate out plainly/i)).toBeVisible()
    expect(seen.investigation?.checkpoints.plate).toMatchObject({ status: 'unreadable', wrong: 0 })
  })

  it('closes with Escape and keeps what was typed', async () => {
    const { user } = setup()
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    await user.type(grounds(), 'ASH')
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Warrant application' })).not.toBeInTheDocument(),
    )
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    expect(grounds()).toHaveValue('ASH')
  })

  it('grants the warrant for the right answer and unseals the records', async () => {
    const { user, seen } = setup()
    await user.click(within(panel()).getByRole('button', { name: /apply for a warrant/i }))
    await user.type(grounds(), 'ash 7302')
    await user.click(submit())
    expect(await within(panel()).findByText(/warrant granted/i)).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Warrant application' })).not.toBeInTheDocument(),
    )
    expect(seen.desktop?.warrantShown).toBe('plate')
    expect(seen.investigation?.checkpoints.plate?.status).toBe('granted')
    expect(within(panel()).getByRole('button', { name: 'Request rentals' })).toBeVisible()
    expect(within(panel()).queryByRole('button', { name: /apply for a warrant/i })).toBeNull()
  })
})
