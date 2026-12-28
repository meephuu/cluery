import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { useInvestigation } from '../investigation/investigation'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import type { ColumnSchema, SqlClient, SqlValue } from '../sql'
import { useDesktop } from './desktopState'
import { SchemaViewer } from './SchemaViewer'

const table = (name: string) => ({ name, sql: name })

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
      blurb: '',
      requiresWarrant: false,
      onFile: false,
      tables: [table('vehicles'), table('stolen_reports')],
    },
    {
      id: 'halcyon',
      name: 'The Halcyon',
      blurb: '',
      requiresWarrant: false,
      onFile: false,
      tables: [table('guests')],
    },
  ],
}

const col = (name: string, primaryKey = false): ColumnSchema => ({
  name,
  type: name === 'id' || name === 'room' ? 'INTEGER' : 'TEXT',
  notNull: true,
  primaryKey,
})

/** What the stand-in database holds for each table: its columns, row count and first rows. */
const TABLES: Record<string, { columns: ColumnSchema[]; rowCount: number; rows: SqlValue[][] }> = {
  vehicles: {
    columns: [col('plate', true), col('make'), col('owner')],
    rowCount: 240,
    rows: [
      ['ASH-1680', 'Kestrel', 'Hamid Sato'],
      ['ASH-9520', 'Halden', null],
    ],
  },
  stolen_reports: {
    columns: [col('id', true), col('plate'), col('reported_by')],
    rowCount: 52,
    rows: [[1, 'ASH-2752', 'Nadia Achterberg']],
  },
  guests: {
    columns: [col('booking_no', true), col('guest_name'), col('room')],
    rowCount: 10,
    rows: [['HAL-89801', 'Ines Marchetti', 307]],
  },
}

function fakeDatabase(): SqlClient {
  const loaded: string[] = []
  return {
    runScript(sql) {
      loaded.push(sql) // the table's "sql" is its name
      return Promise.resolve()
    },
    schema: () =>
      Promise.resolve(
        loaded.map((name) => ({
          name,
          columns: TABLES[name]!.columns,
          rowCount: TABLES[name]!.rowCount,
        })),
      ),
    query(sql) {
      const name = /FROM "(\w+)"/.exec(sql)![1]!
      const t = TABLES[name]!
      return Promise.resolve({
        results: [
          {
            sql,
            columns: t.columns.map((c) => c.name),
            rows: t.rows,
            rowCount: t.rows.length,
            truncated: false,
            rowsModified: 0,
          },
        ],
        durationMs: 0,
      })
    },
    restore: () => Promise.resolve(),
    reset: () => Promise.resolve(),
    dispose: () => {},
  }
}

function Harness() {
  const desktop = useDesktop()
  const { request } = useInvestigation()
  return (
    <>
      <SchemaViewer live state={desktop} />
      <button type="button" onClick={() => request('motor-registry', 'vehicles')}>
        get vehicles
      </button>
      <button type="button" onClick={() => request('motor-registry', 'stolen_reports')}>
        get stolen_reports
      </button>
      <button type="button" onClick={() => request('halcyon', 'guests')}>
        get guests
      </button>
      <output aria-label="open windows">{desktop.windows.map((w) => w.id).join(',')}</output>
    </>
  )
}

function setup(bundle: CaseBundle | null = BUNDLE) {
  render(
    <InvestigationProvider bundle={bundle ?? undefined} filingMs={0} createClient={fakeDatabase}>
      <Harness />
    </InvestigationProvider>,
  )
  return userEvent.setup()
}

async function receive(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(screen.getByRole('button', { name: `get ${name}` }))
  await screen.findAllByRole('tab')
  await act(() => Promise.resolve())
}

const panel = () => screen.getByRole('tabpanel')

describe('SchemaViewer', () => {
  it('points to Records Request until something is on file', async () => {
    const user = setup()
    expect(screen.getByText('No records on file yet.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Open Records Request' }))
    expect(screen.getByRole('status', { name: 'open windows' })).toHaveTextContent('records')
  })

  it('lists received tables by organisation and shows the first', async () => {
    const user = setup()
    await receive(user, 'guests', 'vehicles')
    const list = screen.getByRole('tablist', { name: 'Tables on file' })
    expect(list).toHaveTextContent(
      /Bellmont Motor Registry\s*vehicles\s*240\s*The Halcyon\s*guests\s*10/,
    )
    // Directory order, not the order they came in.
    expect(screen.getByRole('tab', { name: /vehicles/ })).toHaveAttribute('aria-selected', 'true')
    expect(within(panel()).getByRole('heading', { name: 'vehicles' })).toBeVisible()
    expect(within(panel()).getByText(/Bellmont Motor Registry · 240 rows/)).toBeVisible()
  })

  it('shows columns, types, keys and the first rows', async () => {
    const user = setup()
    await receive(user, 'vehicles')
    const columns = within(panel()).getAllByRole('table')[0]!
    expect(within(columns).getByRole('row', { name: /plate TEXT KEY/ })).toBeVisible()
    const grid = within(panel()).getByRole('table', { name: 'First rows of vehicles' })
    expect(within(grid).getByRole('row', { name: 'ASH-1680 Kestrel Hamid Sato' })).toBeVisible()
    expect(within(grid).getByRole('row', { name: 'ASH-9520 Halden NULL' })).toBeVisible()
  })

  it('marks columns another received table shares, but never id', async () => {
    const user = setup()
    await receive(user, 'vehicles', 'stolen_reports')
    const columns = () => within(panel()).getAllByRole('table')[0]!
    expect(
      within(columns()).getByRole('row', { name: /^plate .*also in stolen_reports/ }),
    ).toBeVisible()
    expect(within(columns()).getByRole('row', { name: /^owner TEXT$/ })).toBeVisible()

    await user.click(screen.getByRole('tab', { name: /stolen_reports/ }))
    expect(within(columns()).getByRole('row', { name: /^plate .*also in vehicles/ })).toBeVisible()
    expect(within(columns()).getByRole('row', { name: /^id INTEGER KEY$/ })).toBeVisible()
  })

  it('moves between tables with the arrow keys', async () => {
    const user = setup()
    await receive(user, 'vehicles', 'guests')
    act(() => screen.getByRole('tab', { name: /vehicles/ }).focus())
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('tab', { name: /guests/ })).toHaveFocus()
    expect(within(panel()).getByRole('heading', { name: 'guests' })).toBeVisible()
  })

  it('says so when there is no case', () => {
    setup(null)
    expect(screen.getByText('No open case.')).toBeVisible()
  })
})
