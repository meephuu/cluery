import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { caseLabel } from '../case/load'
import type { CaseBundle, CaseSource } from '../case/types'
import { checkAnswer } from '../lib/answers'
import { createSqlClient, type QueryResult, type SqlClient } from '../sql'
import { readProgress, useSaveProgress, type SavedWarrant } from '../state/progress'
import { WARRANT_JUDGE } from '../world/organisations'
import { closeness as closenessOf, findsAnswer, pinpoints } from './closeness'
import {
  FILING_MS,
  InvestigationContext,
  SAMPLE_ROWS,
  type Checkpoint,
  type Investigation,
  type ReceivedTable,
  type TableRequest,
} from './investigation'

interface State {
  caseId: string | undefined
  requests: Partial<Record<string, TableRequest>>
  /** Outside tables received: they come back when the player returns to the case. */
  tables: string[]
  warrants: SavedWarrant[]
  checkpoints: Partial<Record<string, Checkpoint>>
  queriesRun: number
  /** A query has turned up the answer. */
  found: boolean
  /** The first query that turned up each answer, by objective id. */
  foundBy: Partial<Record<string, string>>
  hintsRead: number
}

/** A case as the player left it, or untouched. Its tables load again when the computer is used. */
const resume = (caseId: string | undefined): State => ({
  caseId,
  requests: {},
  tables: [],
  warrants: [],
  checkpoints: {},
  queriesRun: 0,
  found: false,
  foundBy: {},
  hintsRead: 0,
  ...readProgress(caseId).investigation,
})

/** The applications as saved: one still with the court when the player leaves was never answered. */
function answered(checkpoints: State['checkpoints']): State['checkpoints'] {
  const kept: State['checkpoints'] = {}
  for (const [id, c] of Object.entries(checkpoints)) {
    if (c && c.status !== 'filing') kept[id] = c
    else if (c && c.wrong > 0) kept[id] = { ...c, status: 'denied' }
  }
  return kept
}

const sqlText = (text: string) => `'${text.replace(/'/g, "''")}'`

/** The player's clock, as the database writes times: YYYY-MM-DD HH:MM:SS. */
function timestamp(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

/** Puts a warrant on file in the bureau's warrants table. */
function warrantRow(bundle: CaseBundle, source: CaseSource, grantedAt: string): string {
  const row = [
    source.name,
    grantedAt,
    WARRANT_JUDGE,
    `Records for ${caseLabel(bundle.number)}: ${bundle.title}`,
  ]
  return `INSERT INTO warrants (source, granted_at, judge, reason) VALUES (${row.map(sqlText).join(', ')});`
}

/** The case's bureau keeps a warrants table. */
const filesWarrants = (bundle: CaseBundle) =>
  bundle.sources.some((s) => s.onFile && s.tables.some((t) => t.name === 'warrants'))

/** A table's columns, row count and first rows, as the database holds it now. */
async function describe(db: SqlClient, name: string): Promise<ReceivedTable> {
  const schema = (await db.schema()).find((t) => t.name === name)
  const first = await db.query(`SELECT * FROM "${name}" LIMIT ${SAMPLE_ROWS}`)
  return {
    status: 'received',
    rowCount: schema?.rowCount ?? 0,
    columns: schema?.columns ?? [],
    sample: first.results.at(-1)?.rows ?? [],
  }
}

/**
 * Holds the investigation of the case on the desk: one SQL engine per case, the table requests and the
 * warrants granted. The engine starts when the player first uses the computer (`active`), and the
 * bureau's own files load into it then, along with everything the player had received if they've been on the
 * case before; outside records load as they are requested. What the player has done is saved as they go.
 */
export function InvestigationProvider({
  bundle,
  active = false,
  solved = false,
  gaveUp = false,
  filingMs = FILING_MS,
  createClient = createSqlClient,
  children,
}: {
  bundle: CaseBundle | undefined
  /** The player is at the computer: open the bureau's files. */
  active?: boolean
  /** The case is solved: queries run from now on are not counted. */
  solved?: boolean
  /** The player gave up on it: nothing is counted any more either, but the answer wasn't found. */
  gaveUp?: boolean
  filingMs?: number
  /** Makes the case database. Tests pass one backed by an in-process engine. */
  createClient?: () => SqlClient
  children: ReactNode
}) {
  const caseId = bundle?.id
  const over = solved || gaveUp
  const [stored, setStored] = useState<State>(() => resume(caseId))
  const state = stored.caseId === caseId ? stored : resume(caseId)
  /** What the player had done when they came back to the case: this session adds to it. */
  const before = useMemo(() => resume(caseId), [caseId])

  /** The case on the desk now, for answers that come back after the player moved on. */
  const currentCase = useRef(caseId)
  useEffect(() => {
    currentCase.current = caseId
  }, [caseId])

  /** Tables filed or received, by case: guards double clicks before the state catches up. */
  const filed = useRef(new Set<string>())
  /** Warrants granted, by case: each one is written to the bureau's warrants table once. */
  const granted = useRef(new Set<string>())

  const client = useRef<{ caseId: string | undefined; sql: SqlClient } | null>(null)
  /** The case's bureau files loading or loaded, so they load once. */
  const bureau = useRef<{ caseId: string; ready: Promise<void>; token: object } | null>(null)
  const sql = useCallback((): SqlClient => {
    let held = client.current
    if (!held || held.caseId !== caseId) {
      held?.sql.dispose()
      held = { caseId, sql: createClient() }
      client.current = held
    }
    return held.sql
  }, [caseId, createClient])
  // Leaving a case, or the desk, stops its engine.
  useEffect(
    () => () => {
      client.current?.sql.dispose()
      client.current = null
      bureau.current = null
    },
    [caseId],
  )

  /** Change one table's request, unless the player has moved on to another case since. */
  const settle = useCallback(
    (forCase: string, table: string, next: TableRequest, change?: Pick<State, 'tables'>) => {
      setStored((s) => {
        if (currentCase.current !== forCase) return s
        const base = s.caseId === forCase ? s : resume(forCase)
        const tables = [...base.tables, ...(change?.tables ?? [])]
        return {
          ...base,
          requests: { ...base.requests, [table]: next },
          tables: change ? [...new Set(tables)] : base.tables,
        }
      })
    },
    [],
  )

  /** Load the bureau's files, and the tables and warrants of an earlier visit, once per case. */
  const openBureau = useCallback((): Promise<void> => {
    if (!bundle) return Promise.resolve()
    if (bureau.current?.caseId === bundle.id) return bureau.current.ready
    const forCase = bundle.id
    const files = bundle.sources.filter((s) => s.onFile).flatMap((s) => s.tables)
    const received = bundle.sources
      .filter((s) => !s.onFile)
      .flatMap((s) => s.tables)
      .filter((t) => before.tables.includes(t.name))
    const warrants = filesWarrants(bundle)
      ? before.warrants.flatMap((w) => {
          const source = bundle.sources.find((s) => s.id === w.source)
          return source ? [warrantRow(bundle, source, w.grantedAt)] : []
        })
      : []
    const tables = [
      ...files.map((t) =>
        t.name === 'warrants' ? { ...t, sql: [t.sql, ...warrants].join('\n') } : t,
      ),
      ...received,
    ]
    for (const t of tables) {
      filed.current.add(`${forCase}\n${t.name}`)
      settle(forCase, t.name, { status: 'filing' })
    }
    const db = sql()
    /** A load that was superseded (its engine stopped) settles nothing. */
    const token = {}
    const current = () => bureau.current?.token === token
    const ready = (async () => {
      for (const t of tables) {
        try {
          await db.runScript(t.sql)
          const received = await describe(db, t.name)
          if (current()) settle(forCase, t.name, received)
        } catch (error) {
          if (!current()) return
          filed.current.delete(`${forCase}\n${t.name}`)
          settle(forCase, t.name, { status: 'failed', message: String(error) })
        }
      }
    })()
    bureau.current = { caseId: forCase, ready, token }
    return ready
  }, [bundle, before, settle, sql])

  useEffect(() => {
    if (active && bundle) void openBureau()
  }, [active, bundle, openBureau])

  const { warrants, requests, tables, checkpoints, queriesRun, found, foundBy, hintsRead } = state
  const progress = useMemo(
    () => ({
      tables,
      warrants,
      checkpoints: answered(checkpoints),
      queriesRun,
      found,
      foundBy,
      hintsRead,
    }),
    [tables, warrants, checkpoints, queriesRun, found, foundBy, hintsRead],
  )
  useSaveProgress(caseId, 'investigation', progress)

  const countQuery = useCallback(() => {
    if (over || !caseId) return
    const forCase = caseId
    setStored((s) => {
      const base = s.caseId === forCase ? s : resume(forCase)
      return { ...base, queriesRun: base.queriesRun + 1 }
    })
  }, [over, caseId])

  const checkResult = useCallback(
    (result: QueryResult, query: string) => {
      if (!bundle || over) return
      const forCase = bundle.id
      for (const objective of bundle.objectives) {
        if (foundBy[objective.id] !== undefined) continue
        void pinpoints(bundle, objective, result)
          .then((finds) => {
            if (!finds) return
            setStored((s) =>
              s.caseId === forCase && s.foundBy[objective.id] === undefined
                ? { ...s, foundBy: { ...s.foundBy, [objective.id]: query.trim() } }
                : s,
            )
          })
          .catch(() => {
            // The solution just doesn't show the player's own query.
          })
      }
      if (found) return
      void findsAnswer(bundle, checkpoints, result)
        .then((finds) => {
          if (finds) setStored((s) => (s.caseId === forCase ? { ...s, found: true } : s))
        })
        .catch(() => {
          // The mug just doesn't fill: nothing the player is waiting for.
        })
    },
    [bundle, checkpoints, found, foundBy, over],
  )
  const closeness = useMemo(
    () => closenessOf(bundle, { tables, checkpoints, found: found || solved }),
    [bundle, tables, checkpoints, found, solved],
  )

  const readHint = useCallback(
    (number: number) => {
      if (over || !caseId) return
      const forCase = caseId
      setStored((s) => {
        const base = s.caseId === forCase ? s : resume(forCase)
        return base.hintsRead >= number ? s : { ...base, hintsRead: number }
      })
    },
    [over, caseId],
  )

  const isLocked = useCallback(
    (source: CaseSource) => source.requiresWarrant && !warrants.some((w) => w.source === source.id),
    [warrants],
  )

  const request = useCallback(
    (sourceId: string, tableName: string) => {
      if (!bundle) return
      const source = bundle.sources.find((s) => s.id === sourceId)
      const table = source?.tables.find((t) => t.name === tableName)
      // The bureau's own files are never requested: they open with the computer.
      if (!source || !table || source.onFile || isLocked(source)) return
      const key = `${bundle.id}\n${tableName}`
      if (filed.current.has(key)) return
      // Received on an earlier visit: it comes back with the bureau's files.
      if (before.tables.includes(tableName) && !bureau.current) {
        void openBureau()
        return
      }
      filed.current.add(key)

      const forCase = bundle.id
      settle(forCase, tableName, { status: 'filing' })
      const db = sql()
      const delay = new Promise((resolve) => setTimeout(resolve, filingMs))
      const load = async () => {
        await db.runScript(table.sql)
        return describe(db, tableName)
      }
      void Promise.all([load(), delay])
        .then(([received]) => settle(forCase, tableName, received, { tables: [tableName] }))
        .catch((error: unknown) => {
          // A bounced request can be filed again.
          filed.current.delete(key)
          const message = error instanceof Error ? error.message : String(error)
          settle(forCase, tableName, { status: 'failed', message })
        })
    },
    [bundle, before, filingMs, isLocked, openBureau, settle, sql],
  )

  const grantWarrant = useCallback(
    (sourceId: string) => {
      if (!bundle) return
      const forCase = bundle.id
      const key = `${forCase}\n${sourceId}`
      if (granted.current.has(key) || before.warrants.some((w) => w.source === sourceId)) return
      granted.current.add(key)
      const grantedAt = timestamp()
      setStored((s) => {
        const base = s.caseId === forCase ? s : resume(forCase)
        return { ...base, warrants: [...base.warrants, { source: sourceId, grantedAt }] }
      })
      // The warrant goes on file in the bureau's warrants table, where the player can query it.
      const source = bundle.sources.find((s) => s.id === sourceId)
      if (!source || !filesWarrants(bundle)) return
      const db = sql()
      void openBureau()
        .then(async () => {
          await db.runScript(warrantRow(bundle, source, grantedAt))
          settle(forCase, 'warrants', await describe(db, 'warrants'))
        })
        .catch(() => {
          // The warrant still counts; only its row in the bureau's table is missing.
        })
    },
    [bundle, before, openBureau, settle, sql],
  )

  /** Applications with the court, by case: guards double submits before the state catches up. */
  const applying = useRef(new Set<string>())

  const answerCheckpoint = useCallback(
    (objectiveId: string, answer: string) => {
      const objective = bundle?.objectives.find((o) => o.id === objectiveId)
      if (!bundle || !objective || objective.unlocks.length === 0 || !answer.trim()) return
      const forCase = bundle.id
      const key = `${forCase}\n${objectiveId}`
      if (applying.current.has(key) || before.checkpoints[objectiveId]?.status === 'granted') return
      applying.current.add(key)

      const setCheckpoint = (change: (c: Checkpoint | undefined) => Checkpoint) =>
        setStored((s) => {
          if (currentCase.current !== forCase) return s
          const base = s.caseId === forCase ? s : resume(forCase)
          const next = change(base.checkpoints[objectiveId])
          return { ...base, checkpoints: { ...base.checkpoints, [objectiveId]: next } }
        })
      setCheckpoint((c) => ({ status: 'filing', wrong: c?.wrong ?? 0 }))

      const delay = new Promise((resolve) => setTimeout(resolve, filingMs))
      void Promise.all([checkAnswer(forCase, objective, answer), delay]).then(([verdict]) => {
        if (verdict === 'correct') {
          // Stays in `applying`: a granted warrant is never applied for again.
          setCheckpoint((c) => ({
            status: 'granted',
            wrong: c?.wrong ?? 0,
            grantedAt: timestamp(),
          }))
          for (const sourceId of objective.unlocks) grantWarrant(sourceId)
          return
        }
        applying.current.delete(key)
        setCheckpoint((c) =>
          verdict === 'unreadable'
            ? { status: 'unreadable', wrong: c?.wrong ?? 0 }
            : { status: 'denied', wrong: (c?.wrong ?? 0) + 1 },
        )
      })
    },
    [bundle, before, filingMs, grantWarrant],
  )

  const value = useMemo<Investigation>(
    () => ({
      bundle,
      requests,
      isLocked,
      request,
      grantWarrant,
      checkpoints,
      answerCheckpoint,
      queriesRun,
      countQuery,
      checkResult,
      foundBy,
      closeness,
      hintsRead,
      readHint,
      sql,
      filingMs,
    }),
    [
      bundle,
      requests,
      isLocked,
      request,
      grantWarrant,
      checkpoints,
      answerCheckpoint,
      queriesRun,
      countQuery,
      checkResult,
      foundBy,
      closeness,
      hintsRead,
      readHint,
      sql,
      filingMs,
    ],
  )
  return <InvestigationContext value={value}>{children}</InvestigationContext>
}
