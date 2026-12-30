// The investigation: the case's database and the records the player has asked for. The Records Request
// app files requests here; the Query Terminal and Schema Viewer read the same database. The state lives
// in InvestigationProvider; components read it with useInvestigation().
import { createContext, useContext } from 'react'
import type { CaseBundle, CaseObjective, CaseSource } from '../case/types'
import type { ColumnSchema, QueryResult, SqlClient, SqlValue } from '../sql'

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

/** Where a checkpoint's warrant application stands, by objective id. No entry: never filed. */
export interface Checkpoint {
  /** With the court; DENIED (wrong, counted); not something the court can read; or GRANTED. */
  status: 'filing' | 'denied' | 'unreadable' | 'granted'
  /** Wrong answers filed, for the case's stats (#t26). Unreadable ones don't count. */
  wrong: number
  /** When the judge signed, as the database writes times. */
  grantedAt?: string
}

/** The checkpoint question whose answer wins the warrant for a source, if it needs one. */
export function checkpointFor(
  bundle: CaseBundle | undefined,
  source: CaseSource,
): CaseObjective | undefined {
  if (!source.requiresWarrant) return undefined
  return bundle?.objectives.find((o) => o.unlocks.includes(source.id))
}

export interface Investigation {
  /** The case being worked, or undefined while there is none. */
  bundle: CaseBundle | undefined
  /** By table name (table names are unique across a case's sources). */
  requests: Partial<Record<string, TableRequest>>
  /** True while the source needs a warrant the player doesn't hold yet. */
  isLocked(source: CaseSource): boolean
  /** File a request for one table. Ignored for locked sources and tables already filed or received. */
  request(sourceId: string, table: string): void
  /** A solved checkpoint grants the warrant for a source. */
  grantWarrant(sourceId: string): void
  /** Warrant applications, by checkpoint objective id. */
  checkpoints: Partial<Record<string, Checkpoint>>
  /**
   * Apply for a warrant: check the answer to a checkpoint question. After a short wait at the court it
   * is GRANTED, which grants every source the checkpoint unlocks, or DENIED. Ignored while filing or once
   * granted.
   */
  answerCheckpoint(objectiveId: string, answer: string): void
  /** Queries the player has run on this case, until it was solved: for the case's result. */
  queriesRun: number
  /** The Query Terminal ran a query. Not counted once the case is solved. */
  countQuery(): void
  /** The Query Terminal got a result for a query: notices when it turns up an answer. */
  checkResult(result: QueryResult, query: string): void
  /** The player's first query that turned up each answer, by objective id: the solution shows it by the bureau's. */
  foundBy: Partial<Record<string, string>>
  /** How close the player is to answering, from 0 to 1 (see closeness.ts). The coffee mug shows it. */
  closeness: number
  /** Hints read on this case until it was solved: they are read in order. */
  hintsRead: number
  /** The player has read the hints up to this one, counting from 1. */
  readHint(number: number): void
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
