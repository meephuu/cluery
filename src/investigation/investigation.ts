// The investigation: the case's database and the records the player has asked for. The Records Request
// app files requests here; the Query Terminal and Schema Viewer read the same database. The state lives
// in InvestigationProvider; components read it with useInvestigation().
import { createContext, useContext } from 'react'
import type { CaseBundle, CaseSource } from '../case/types'
import type { ColumnSchema, SqlClient, SqlValue } from '../sql'

/** How many rows of each received table the Schema Viewer shows. */
export const SAMPLE_ROWS = 5

/** A received table as the records office handed it over: its columns and its first rows. */
export interface ReceivedTable {
  status: 'received'
  rowCount: number
  columns: ColumnSchema[]
  /** The first SAMPLE_ROWS rows, in the order of `columns`. */
  sample: SqlValue[][]
}

/** Where one table's request stands. A table with no entry has not been requested. */
export type TableRequest =
  { status: 'filing' } | ReceivedTable | { status: 'failed'; message: string }

export interface Investigation {
  /** The case being worked, or undefined while there is none. */
  bundle: CaseBundle | undefined
  /** By table name (table names are unique across a case's sources). */
  requests: Partial<Record<string, TableRequest>>
  /** True while the source needs a warrant the player doesn't hold yet. */
  isLocked(source: CaseSource): boolean
  /** File a request for one table. Ignored for locked sources and tables already filed or received. */
  request(sourceId: string, table: string): void
  /** A solved checkpoint grants the warrant for a source (roadmap #t22). */
  grantWarrant(sourceId: string): void
  /** The case database: holds exactly the tables received so far. Started on first use. */
  sql(): SqlClient
  /** How long a request takes to come back, in ms. */
  filingMs: number
}

/** How long a request takes to come back, so it feels like paperwork. 0 with reduced motion. */
export const FILING_MS = 1100

export const InvestigationContext = createContext<Investigation | null>(null)

export function useInvestigation(): Investigation {
  const value = useContext(InvestigationContext)
  if (!value) throw new Error('useInvestigation needs an InvestigationProvider')
  return value
}
