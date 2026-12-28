import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { useInvestigation } from '../investigation/investigation'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import type { SqlClient } from '../sql'
import { useDesktop } from './desktopState'
import { RecordsRequest } from './RecordsRequest'

const BUNDLE: CaseBundle = {
  formatVersion: CASE_FORMAT_VERSION,
  id: 'test-case',
  number: 1,
  date: null,
  title: 'Test Case',
  difficulty: 1,
  concepts: ['select'],
  tagline: 'A test.',
  briefing: '',
  evidence: [],
  objectives: [],
  keyTables: [],
  hints: [],
  sources: [
    {
      id: 'motor-registry',
      name: 'Bellmont Motor Registry',
      blurb: 'Every vehicle registered in Bellmont.',
      requiresWarrant: false,
      onFile: false,
      tables: [
        { name: 'vehicles', sql: 'CREATE TABLE vehicles (plate TEXT); -- 3 rows' },
        { name: 'stolen_reports', sql: 'CREATE TABLE stolen_reports (plate TEXT); -- 1 rows' },
      ],
    },
    {
      id: 'quickline',
      name: 'Quickline Van Hire',
      blurb: 'Rental records. It takes a warrant.',
      requiresWarrant: true,
      onFile: false,
      tables: [{ name: 'rentals', sql: 'CREATE TABLE rentals (plate TEXT); -- 2 rows' }],
    },
  ],
}

/** A stand-in database: the row count is read from the script's trailing comment. */
function fakeDatabase(options: { fail?: () => boolean } = {}) {
  const scripts: string[] = []
  const tables: { name: string; rowCount: number }[] = []
  const client = {
    runScript(sql: string) {
      if (options.fail?.()) return Promise.reject(new Error('The SQL engine crashed.'))
      scripts.push(sql)
      tables.push({
        name: /CREATE TABLE (\w+)/.exec(sql)![1],
        rowCount: Number(/-- (\d+) rows/.exec(sql)![1]),
      })
      return Promise.resolve()
    },
    schema: () => Promise.resolve(tables.map((t) => ({ ...t, columns: [] }))),
    query: () =>
      Promise.resolve({
        results: [
          {
            sql: '',
            columns: ['plate'],
            rows: [['ASH-0001']],
            rowCount: 1,
            truncated: false,
            rowsModified: 0,
          },
        ],
        durationMs: 0,
      }),
    restore: () => Promise.resolve(),
    reset: () => Promise.resolve(),
    dispose: () => {},
  } satisfies SqlClient
  return { client, scripts }
}

function GrantButton() {
  const { grantWarrant } = useInvestigation()
  return (
    <button type="button" onClick={() => grantWarrant('quickline')}>
      grant
    </button>
  )
}

function Harness() {
  const desktop = useDesktop()
  return (
    <>
      <RecordsRequest live state={desktop} />
      <GrantButton />
    </>
  )
}

function setup(options: { bundle?: CaseBundle; fail?: () => boolean; active?: boolean } = {}) {
  const db = fakeDatabase({ fail: options.fail })
  let created = 0
  const bundle = 'bundle' in options ? options.bundle : BUNDLE
  render(
    <InvestigationProvider
      bundle={bundle}
      active={options.active}
      filingMs={0}
      createClient={() => {
        created++
        return db.client
      }}
    >
      <Harness />
    </InvestigationProvider>,
  )
  return { user: userEvent.setup(), db, created: () => created }
}

const tab = (name: RegExp) => screen.getByRole('tab', { name })
const panel = () => screen.getByRole('tabpanel')

describe('RecordsRequest', () => {
  it('lists the organisations and shows the first one', () => {
    setup()
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    expect(tab(/motor registry/i)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/quickline/i)).toHaveTextContent(/warrant required/i)
    expect(within(panel()).getByRole('heading', { name: 'Bellmont Motor Registry' })).toBeVisible()
    expect(within(panel()).getByRole('button', { name: 'Request vehicles' })).toBeVisible()
  })

  it('does not start the database until the first request', async () => {
    const { user, db, created } = setup()
    expect(created()).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Request vehicles' }))
    expect(await within(panel()).findByText(/received · 3 rows/i)).toBeVisible()
    expect(created()).toBe(1)
    expect(db.scripts).toEqual([BUNDLE.sources[0].tables[0].sql])
    expect(screen.queryByRole('button', { name: 'Request vehicles' })).not.toBeInTheDocument()
    expect(tab(/motor registry/i)).toHaveTextContent('1 of 2 tables received')
  })

  it('files each table only once', async () => {
    const { user, db } = setup()
    const button = screen.getByRole('button', { name: 'Request stolen_reports' })
    await user.dblClick(button)
    expect(await within(panel()).findByText(/received · 1 row$/i)).toBeVisible()
    expect(db.scripts).toHaveLength(1)
  })

  it('keeps warrant sources sealed until the warrant comes through', async () => {
    const { user, db } = setup()
    await user.click(tab(/quickline/i))
    expect(within(panel()).getByText(/these records are protected/i)).toBeVisible()
    expect(within(panel()).getByText('Sealed')).toBeVisible()
    expect(within(panel()).queryByRole('button')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'grant' }))
    await user.click(within(panel()).getByRole('button', { name: 'Request rentals' }))
    expect(await within(panel()).findByText(/received · 2 rows/i)).toBeVisible()
    expect(db.scripts).toHaveLength(1)
  })

  it('lets a bounced request be filed again', async () => {
    let failing = true
    const { user } = setup({ fail: () => failing })
    await user.click(screen.getByRole('button', { name: 'Request vehicles' }))
    expect(await within(panel()).findByText('Request bounced')).toBeVisible()
    failing = false
    await user.click(within(panel()).getByRole('button', { name: 'Retry request for vehicles' }))
    expect(await within(panel()).findByText(/received · 3 rows/i)).toBeVisible()
  })

  it('moves between organisations with the arrow keys', async () => {
    const { user } = setup()
    act(() => tab(/motor registry/i).focus())
    await user.keyboard('{ArrowDown}')
    expect(tab(/quickline/i)).toHaveFocus()
    expect(tab(/quickline/i)).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowDown}')
    expect(tab(/motor registry/i)).toHaveFocus()
  })

  it('shows the bureau first, its files on file from the start', async () => {
    const bundle: CaseBundle = {
      ...BUNDLE,
      sources: [
        {
          id: 'bbi',
          name: 'Bellmont Bureau of Investigation',
          blurb: 'Your own agency.',
          requiresWarrant: false,
          onFile: true,
          tables: [{ name: 'agents', sql: 'CREATE TABLE agents (name TEXT); -- 10 rows' }],
        },
        ...BUNDLE.sources,
      ],
    }
    setup({ bundle, active: true })
    expect(tab(/bureau of investigation/i)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/bureau of investigation/i)).toHaveTextContent(/your agency · 1 table/i)
    expect(await within(panel()).findByText(/on file · 10 rows/i)).toBeVisible()
    expect(within(panel()).queryByRole('button')).not.toBeInTheDocument()
    expect(within(panel()).getByText(/already in your case database/i)).toBeVisible()
  })

  it('says so when there is no case', () => {
    setup({ bundle: undefined })
    expect(screen.getByText('No open case.')).toBeVisible()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})
