import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import { createSqlClient, type SqlClient } from '../sql'
import { fakeWorker, nodeHandler } from '../sql/test-utils'
import { completionSchema } from './completion'
import { useDesktop } from './desktopState'
import { QueryTerminal } from './QueryTerminal'

const BUNDLE: CaseBundle = {
  formatVersion: CASE_FORMAT_VERSION,
  id: 'test-case',
  number: 1,
  date: null,
  title: 'The Test',
  difficulty: 1,
  concepts: ['select'],
  tagline: '',
  briefing: '',
  evidence: [],
  objectives: [],
  hints: [],
  sources: [
    {
      id: 'bbi',
      name: 'Bellmont Bureau of Investigation',
      blurb: '',
      requiresWarrant: false,
      onFile: true,
      tables: [
        {
          name: 'persons_of_interest',
          sql: `CREATE TABLE persons_of_interest (id INTEGER PRIMARY KEY, full_name TEXT, role TEXT);
INSERT INTO persons_of_interest VALUES (1, 'Edwin Mercer', 'victim'), (2, 'Felix Amadi', 'witness');`,
        },
      ],
    },
    {
      id: 'motor-registry',
      name: 'Bellmont Motor Registry',
      blurb: '',
      requiresWarrant: false,
      onFile: false,
      tables: [{ name: 'vehicles', sql: 'CREATE TABLE vehicles (plate TEXT, owner TEXT);' }],
    },
  ],
}

function setup({ text, bundle = BUNDLE }: { text?: string; bundle?: CaseBundle | null } = {}) {
  const clients: SqlClient[] = []
  function Harness() {
    const state = useDesktop()
    useEffect(() => {
      if (text) state.setQueryText(text)
    }, []) // oxlint-disable-line react-hooks/exhaustive-deps
    return <QueryTerminal live state={state} />
  }
  render(
    <InvestigationProvider
      bundle={bundle ?? undefined}
      active
      filingMs={0}
      createClient={() => {
        const client = createSqlClient({ createWorker: () => fakeWorker(nodeHandler()) })
        clients.push(client)
        return client
      }}
    >
      <Harness />
    </InvestigationProvider>,
  )
  return { user: userEvent.setup(), clients }
}

const results = () => screen.getByRole('region', { name: 'Results' })

describe('QueryTerminal', () => {
  it('says so when there is no case', () => {
    setup({ bundle: null })
    expect(screen.getByText('No open case.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Run query' })).not.toBeInTheDocument()
  })

  it("runs the starting query on the bureau's files and shows the rows", async () => {
    const { user } = setup()
    expect(within(results()).getByText(/results show up here/i)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Run query' }))

    const grid = await within(results()).findByRole('table', { name: 'Query results' })
    expect(
      within(grid)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['id', 'full_name', 'role'])
    expect(within(grid).getByText('Felix Amadi')).toBeVisible()
    expect(within(results()).getByText(/^2 rows ·/)).toBeVisible()
  })

  it("shows SQLite's message when a query fails", async () => {
    const { user } = setup({ text: 'SELECT nickname FROM persons_of_interest' })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    const alert = await within(results()).findByRole('alert')
    expect(alert).toHaveTextContent('ERROR')
    expect(alert).toHaveTextContent('no such column: nickname')
  })

  it("can't see a table that hasn't been requested", async () => {
    const { user } = setup({ text: 'SELECT * FROM vehicles' })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    expect(await within(results()).findByRole('alert')).toHaveTextContent('no such table: vehicles')
  })

  it('warns that changes stay, and restores the tables', async () => {
    const { user, clients } = setup({
      text: "DELETE FROM persons_of_interest WHERE role = 'witness'",
    })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    expect(await within(results()).findByText(/1 row changed/)).toBeVisible()
    expect(within(results()).getByText(/changes stay until you restore the tables/i)).toBeVisible()

    const restore = vi.spyOn(clients[0]!, 'restore')
    await user.click(screen.getByRole('button', { name: 'Restore tables' }))
    expect(await within(results()).findByText(/tables restored/i)).toBeVisible()
    expect(restore).toHaveBeenCalledOnce()
    const back = await clients[0]!.query('SELECT count(*) FROM persons_of_interest')
    expect(back.results[0]!.rows).toEqual([[2]])
  })
})

describe('completionSchema', () => {
  it('offers only the tables in the case database, with their columns', () => {
    const schema = completionSchema(BUNDLE, {
      persons_of_interest: {
        status: 'received',
        rowCount: 2,
        columns: [
          { name: 'id', type: 'INTEGER', notNull: false, primaryKey: true },
          { name: 'full_name', type: 'TEXT', notNull: false, primaryKey: false },
        ],
        sample: [],
      },
      vehicles: { status: 'filing' },
    })
    expect(schema).toEqual({ persons_of_interest: ['id', 'full_name'] })
  })
})
