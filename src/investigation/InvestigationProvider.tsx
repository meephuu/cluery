import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CaseBundle, CaseSource } from '../case/types'
import { createSqlClient, type SqlClient } from '../sql'
import {
  FILING_MS,
  InvestigationContext,
  type Investigation,
  type TableRequest,
} from './investigation'

interface State {
  caseId: string | undefined
  requests: Partial<Record<string, TableRequest>>
  warrants: string[]
}

const fresh = (caseId: string | undefined): State => ({ caseId, requests: {}, warrants: [] })

/**
 * Holds the investigation of the case on the desk: one SQL engine per case (started on the first
 * request, so the desk never downloads the engine before it's needed), the table requests and the
 * warrants granted. A different case starts afresh.
 */
export function InvestigationProvider({
  bundle,
  filingMs = FILING_MS,
  createClient = createSqlClient,
  children,
}: {
  bundle: CaseBundle | undefined
  filingMs?: number
  /** Makes the case database. Tests pass one backed by an in-process engine. */
  createClient?: () => SqlClient
  children: ReactNode
}) {
  const caseId = bundle?.id
  const [stored, setStored] = useState<State>(() => fresh(caseId))
  const state = stored.caseId === caseId ? stored : fresh(caseId)

  /** The case on the desk now, for answers that come back after the player moved on. */
  const currentCase = useRef(caseId)
  useEffect(() => {
    currentCase.current = caseId
  }, [caseId])

  /** Tables filed or received, by case: guards double clicks before the state catches up. */
  const filed = useRef(new Set<string>())

  const client = useRef<{ caseId: string | undefined; sql: SqlClient } | null>(null)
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
    },
    [caseId],
  )

  /** Change one table's request, unless the player has moved on to another case since. */
  const settle = useCallback((forCase: string, table: string, next: TableRequest) => {
    setStored((s) => {
      if (currentCase.current !== forCase) return s
      const base = s.caseId === forCase ? s : fresh(forCase)
      return { ...base, requests: { ...base.requests, [table]: next } }
    })
  }, [])

  const { warrants, requests } = state
  const isLocked = useCallback(
    (source: CaseSource) => source.requiresWarrant && !warrants.includes(source.id),
    [warrants],
  )

  const request = useCallback(
    (sourceId: string, tableName: string) => {
      if (!bundle) return
      const source = bundle.sources.find((s) => s.id === sourceId)
      const table = source?.tables.find((t) => t.name === tableName)
      if (!source || !table || isLocked(source)) return
      const key = `${bundle.id}\n${tableName}`
      if (filed.current.has(key)) return
      filed.current.add(key)

      const forCase = bundle.id
      settle(forCase, tableName, { status: 'filing' })
      const db = sql()
      const delay = new Promise((resolve) => setTimeout(resolve, filingMs))
      void Promise.all([db.runScript(table.sql).then(() => db.schema()), delay])
        .then(([schema]) => {
          const rowCount = schema.find((t) => t.name === tableName)?.rowCount ?? 0
          settle(forCase, tableName, { status: 'received', rowCount })
        })
        .catch((error: unknown) => {
          // A bounced request can be filed again.
          filed.current.delete(key)
          const message = error instanceof Error ? error.message : String(error)
          settle(forCase, tableName, { status: 'failed', message })
        })
    },
    [bundle, filingMs, isLocked, settle, sql],
  )

  const grantWarrant = useCallback(
    (sourceId: string) => {
      if (!caseId) return
      setStored((s) => {
        const base = s.caseId === caseId ? s : fresh(caseId)
        if (base.warrants.includes(sourceId)) return base
        return { ...base, warrants: [...base.warrants, sourceId] }
      })
    },
    [caseId],
  )

  const value = useMemo<Investigation>(
    () => ({ bundle, requests, isLocked, request, grantWarrant, sql, filingMs }),
    [bundle, requests, isLocked, request, grantWarrant, sql, filingMs],
  )
  return <InvestigationContext value={value}>{children}</InvestigationContext>
}
