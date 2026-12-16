// Messages between the SQL client (main thread) and the SQL worker.
import type { QueryResult, SqlErrorKind, TableSchema } from './types'

export type SqlRequestBody =
  | { type: 'runScript'; sql: string }
  | { type: 'query'; sql: string; maxRows: number }
  | { type: 'schema' }
  | { type: 'reset' }

export type SqlRequest = SqlRequestBody & { id: number }

/** What each request type resolves to. */
export interface SqlResponseValue {
  runScript: null
  query: QueryResult
  schema: TableSchema[]
  reset: null
}

export type SqlResponse =
  | { id: number; ok: true; value: SqlResponseValue[keyof SqlResponseValue] }
  | { id: number; ok: false; error: { kind: SqlErrorKind; message: string } }
