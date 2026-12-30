import { act, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { hashAnswer } from '../lib/answers'
import type { QueryResult, SqlClient } from '../sql'
import { readProgress, saveProgress } from '../state/progress'
import { WARRANT_JUDGE } from '../world/organisations'
import { useInvestigation, type Investigation } from './investigation'
import { InvestigationProvider } from './InvestigationProvider'

const create = (name: string, rows = 0) =>
  `CREATE TABLE ${name} (x TEXT);${'\nINSERT INTO t VALUES\n  (1)'.repeat(rows)}`

const BUNDLE: CaseBundle = {
  formatVersion: CASE_FORMAT_VERSION,
  id: 'test-case',
  number: 7,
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
        { name: 'persons_of_interest', sql: create('persons_of_interest', 2) },
        { name: 'warrants', sql: create('warrants') },
      ],
    },
    {
      id: 'quickline',
      name: 'Quickline Van Hire',
      blurb: '',
      requiresWarrant: true,
      onFile: false,
      tables: [{ name: 'rentals', sql: create('rentals', 3) }],
    },
  ],
}

/** A stand-in database that counts rows: one per "(…)" line, plus one per INSERT into warrants. */
function fakeDatabase() {
  const rows = new Map<string, number>()
  const scripts: string[] = []
  const client: SqlClient = {
    runScript(sql) {
      scripts.push(sql)
      const created = /CREATE TABLE (\w+)/.exec(sql)
      if (created) rows.set(created[1]!, (sql.match(/\n {2}\(/g) ?? []).length)
      else if (sql.startsWith('INSERT INTO warrants'))
        rows.set('warrants', rows.get('warrants')! + 1)
      return Promise.resolve()
    },
    schema: () =>
      Promise.resolve([...rows].map(([name, rowCount]) => ({ name, rowCount, columns: [] }))),
    query: () =>
      Promise.resolve({
        results: [
          { sql: '', columns: [], rows: [], rowCount: 0, truncated: false, rowsModified: 0 },
        ],
        durationMs: 0,
      }),
    restore: () => Promise.resolve(),
    reset: () => Promise.resolve(),
    dispose: () => {},
  }
  return { client, scripts }
}

function setup(active: boolean) {
  const db = fakeDatabase()
  let created = 0
  const seen: { current?: Investigation } = {}
  function Probe() {
    const investigation = useInvestigation()
    useEffect(() => {
      seen.current = investigation
    })
    return null
  }
  const ui = (on: boolean) => (
    <InvestigationProvider
      bundle={BUNDLE}
      active={on}
      filingMs={0}
      createClient={() => {
        created++
        return db.client
      }}
    >
      <Probe />
    </InvestigationProvider>
  )
  const view = render(ui(active))
  return {
    db,
    created: () => created,
    investigation: () => seen.current!,
    activate: () => view.rerender(ui(true)),
  }
}

describe('InvestigationProvider: the bureau', () => {
  it('opens the bureau files when the player reaches the computer, not before', async () => {
    const { investigation, created, activate } = setup(false)
    expect(created()).toBe(0)
    expect(investigation().requests).toEqual({})

    activate()
    await waitFor(() =>
      expect(investigation().requests.persons_of_interest).toMatchObject({
        status: 'received',
        rowCount: 2,
      }),
    )
    expect(investigation().requests.warrants).toMatchObject({ status: 'received', rowCount: 0 })
    expect(created()).toBe(1)
  })

  it('never files a request for the bureau files', async () => {
    const { investigation, db } = setup(false)
    act(() => investigation().request('bbi', 'persons_of_interest'))
    await act(() => Promise.resolve())
    expect(db.scripts).toEqual([])
    expect(investigation().requests.persons_of_interest).toBeUndefined()
  })

  it('puts a granted warrant on file and unseals its source', async () => {
    const { investigation, db } = setup(true)
    await waitFor(() => expect(investigation().requests.warrants?.status).toBe('received'))
    expect(investigation().isLocked(BUNDLE.sources[1]!)).toBe(true)

    act(() => investigation().grantWarrant('quickline'))
    act(() => investigation().grantWarrant('quickline')) // once only
    await waitFor(() =>
      expect(investigation().requests.warrants).toMatchObject({ status: 'received', rowCount: 1 }),
    )
    expect(investigation().isLocked(BUNDLE.sources[1]!)).toBe(false)
    const inserts = db.scripts.filter((s) => s.startsWith('INSERT INTO warrants'))
    expect(inserts).toHaveLength(1)
    expect(inserts[0]).toContain(`'Quickline Van Hire'`)
    expect(inserts[0]).toContain(`'${WARRANT_JUDGE}'`)
    expect(inserts[0]).toContain(`'Records for Case #007: The Test'`)
  })

  it('opens the bureau to record a warrant granted before the computer was used', async () => {
    const { investigation, db } = setup(false)
    act(() => investigation().grantWarrant('quickline'))
    await waitFor(() =>
      expect(investigation().requests.warrants).toMatchObject({ status: 'received', rowCount: 1 }),
    )
    // The table was created before the row went in.
    const order = db.scripts.map((s) =>
      s.startsWith('INSERT INTO warrants') ? 'insert' : s.slice(13, 21),
    )
    expect(order.indexOf('insert')).toBeGreaterThan(order.indexOf('warrants'))
  })
})

describe('InvestigationProvider: coming back to a case', () => {
  const grantedAt = '2027-01-04 09:30:00'

  it('brings back the warrants and received tables, once each', async () => {
    saveProgress(BUNDLE.id, {
      investigation: {
        tables: ['rentals', 'no_longer_in_the_case'],
        warrants: [{ source: 'quickline', grantedAt }],
        checkpoints: { plate: { status: 'granted', wrong: 2, grantedAt } },
        queriesRun: 5,
      },
    })
    const { investigation, db } = setup(true)
    expect(investigation().isLocked(BUNDLE.sources[1]!)).toBe(false)
    expect(investigation().queriesRun).toBe(5)
    expect(investigation().checkpoints.plate).toMatchObject({ status: 'granted', wrong: 2 })
    await waitFor(() =>
      expect(investigation().requests.rentals).toMatchObject({ status: 'received', rowCount: 3 }),
    )

    // Asking again for what is already there changes nothing.
    act(() => investigation().request('quickline', 'rentals'))
    act(() => investigation().grantWarrant('quickline'))
    await act(() => Promise.resolve())
    const all = db.scripts.join('\n')
    expect(all.match(/CREATE TABLE rentals/g)).toHaveLength(1)
    expect(all.match(/INSERT INTO warrants/g)).toHaveLength(1)
    // The warrant keeps the time the judge signed it.
    expect(all).toContain(`'${grantedAt}'`)
  })

  it('saves what the player does as they go', async () => {
    const { investigation } = setup(true)
    act(() => investigation().grantWarrant('quickline'))
    act(() => investigation().request('quickline', 'rentals'))
    act(() => investigation().countQuery())
    await waitFor(() =>
      expect(readProgress(BUNDLE.id).investigation).toMatchObject({
        tables: ['rentals'],
        warrants: [{ source: 'quickline' }],
        queriesRun: 1,
      }),
    )
  })

  it('saves nothing for a case the player has not touched', async () => {
    const { investigation } = setup(true)
    await waitFor(() => expect(investigation().requests.warrants?.status).toBe('received'))
    expect(readProgress(BUNDLE.id).investigation?.tables ?? []).toEqual([])
  })
})

describe('InvestigationProvider: queries run', () => {
  it('counts the queries run until the case is solved', () => {
    const seen: { current?: Investigation } = {}
    function Probe() {
      const investigation = useInvestigation()
      useEffect(() => {
        seen.current = investigation
      })
      return null
    }
    const ui = (solved: boolean) => (
      <InvestigationProvider
        bundle={BUNDLE}
        solved={solved}
        filingMs={0}
        createClient={() => fakeDatabase().client}
      >
        <Probe />
      </InvestigationProvider>
    )
    const view = render(ui(false))
    expect(seen.current!.queriesRun).toBe(0)
    act(() => seen.current!.countQuery())
    act(() => seen.current!.countQuery())
    expect(seen.current!.queriesRun).toBe(2)

    // Poking around after the chief accepted the report doesn't change the case's record.
    view.rerender(ui(true))
    act(() => seen.current!.countQuery())
    expect(seen.current!.queriesRun).toBe(2)
  })

  it('keeps the first query that turned up each answer, until the case is over', async () => {
    const bundle: CaseBundle = {
      ...BUNDLE,
      id: 'found-by',
      objectives: [
        {
          id: 'main',
          prompt: '',
          accept: 'name',
          answerHashes: [await hashAnswer('found-by', 'main', 'nora quill')],
          unlocks: [],
        },
      ],
    }
    const seen: { current?: Investigation } = {}
    function Probe() {
      const investigation = useInvestigation()
      useEffect(() => {
        seen.current = investigation
      })
      return null
    }
    const ui = (gaveUp: boolean) => (
      <InvestigationProvider
        bundle={bundle}
        gaveUp={gaveUp}
        filingMs={0}
        createClient={() => fakeDatabase().client}
      >
        <Probe />
      </InvestigationProvider>
    )
    const names = (...rows: string[]): QueryResult => ({
      results: [
        {
          sql: '',
          columns: ['name'],
          rows: rows.map((r) => [r]),
          rowCount: rows.length,
          truncated: false,
          rowsModified: 0,
        },
      ],
      durationMs: 0,
    })
    const run = (result: QueryResult, query: string) =>
      act(async () => {
        seen.current!.checkResult(result, query)
        await new Promise((resolve) => setTimeout(resolve, 20))
      })

    const view = render(ui(true))
    await run(names('Nora Quill'), 'after giving up')
    expect(seen.current!.foundBy).toEqual({})
    expect(seen.current!.closeness).toBe(0)

    view.rerender(ui(false))
    await run(names('Nora Quill', 'Someone Else'), 'a list')
    expect(seen.current!.foundBy).toEqual({})
    await run(names('Nora Quill'), ' the one ')
    await run(names('Nora Quill'), 'another')
    expect(seen.current!.foundBy).toEqual({ main: 'the one' })
  })
})
