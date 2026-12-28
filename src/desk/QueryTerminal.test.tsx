import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import { createSqlClient, type SqlClient } from '../sql'
import { fakeWorker, nodeHandler } from '../sql/test-utils'
import { useTerminalStore } from '../state/terminal'
import { columnsInScope, completionSchema } from './completion'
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
  keyTables: [],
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

beforeEach(() => {
  localStorage.clear()
  useTerminalStore.setState({ suggestions: true, history: {} })
})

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

  it("tells a failed query in voice, with SQLite's message and a close name", async () => {
    const { user } = setup({ text: 'SELECT fullname FROM persons_of_interest' })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    const alert = await within(results()).findByRole('alert')
    expect(alert).toHaveTextContent('NO SUCH COLUMN')
    expect(alert).toHaveTextContent('The clerk squints')
    expect(alert).toHaveTextContent('no such column: fullname')
    expect(alert).toHaveTextContent('Did you mean full_name?')
  })

  it("can't see a table that hasn't been requested, and says where to get it", async () => {
    const { user } = setup({ text: 'SELECT * FROM vehicles' })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    const alert = await within(results()).findByRole('alert')
    expect(alert).toHaveTextContent('no such table: vehicles')
    expect(alert).toHaveTextContent(/Records Request/)
  })

  it('keeps each query run in the case history, newest first, and puts one back', async () => {
    const { user } = setup({
      text: "SELECT full_name FROM persons_of_interest WHERE role = 'victim'",
    })
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    await within(results()).findByText('Edwin Mercer')
    expect(useTerminalStore.getState().history['test-case']).toEqual([
      "SELECT full_name FROM persons_of_interest WHERE role = 'victim'",
    ])
    useTerminalStore
      .getState()
      .remember('test-case', 'SELECT count(*) AS n FROM persons_of_interest')

    await user.click(screen.getByRole('button', { name: 'Query history' }))
    const menu = screen.getByRole('menu', { name: 'Query history' })
    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((i) => i.textContent)).toEqual([
      'SELECT count(*) AS n FROM persons_of_interest',
      "SELECT full_name FROM persons_of_interest WHERE role = 'victim'",
    ])
    await user.click(items[0]!)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Run query' }))
    const grid = await within(results()).findByRole('table', { name: 'Query results' })
    expect(within(grid).getByRole('columnheader')).toHaveTextContent('n')
  })

  it('switches suggestions off and remembers it', async () => {
    const { user } = setup()
    const toggle = screen.getByRole('button', { name: 'Suggestions' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(useTerminalStore.getState().suggestions).toBe(false)
    expect(localStorage.getItem('cluery:terminal')).toContain('"suggestions":false')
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

describe('columnsInScope', () => {
  const schema = {
    vehicles: ['plate', 'owner_id', 'colour'],
    persons_of_interest: ['id', 'full_name'],
    tickets: ['plate', 'issued_at'],
  }
  const at = (text: string) => {
    const pos = text.indexOf('|')
    const plain = text.replace('|', '')
    let from = pos
    while (from > 0 && /\w/.test(plain[from - 1]!)) from--
    return columnsInScope(plain, from, pos, schema)
  }

  it("offers the columns of the statement's FROM and JOIN tables", () => {
    expect(at('SELECT pl| FROM vehicles v JOIN tickets t ON t.plate = v.plate')).toEqual([
      { column: 'plate', tables: ['vehicles', 'tickets'] },
      { column: 'owner_id', tables: ['vehicles'] },
      { column: 'colour', tables: ['vehicles'] },
      { column: 'issued_at', tables: ['tickets'] },
    ])
  })

  it('reads a comma list in FROM, aliases and quoted names', () => {
    const columns = at('SELECT | FROM "vehicles" AS v, persons_of_interest p').map((c) => c.column)
    expect(columns).toEqual(['plate', 'owner_id', 'colour', 'id', 'full_name'])
  })

  it('offers nothing where a table name goes, or with no table named', () => {
    expect(at('SELECT * FROM veh|')).toEqual([])
    expect(at('SELECT * FROM vehicles, |')).toEqual([])
    expect(at('SELECT * FROM vehicles JOIN |')).toEqual([])
    expect(at('SELECT |')).toEqual([])
  })

  it('looks only at the statement the cursor is in', () => {
    expect(
      at('SELECT * FROM tickets; SELECT | FROM persons_of_interest').map((c) => c.column),
    ).toEqual(['id', 'full_name'])
  })
})
