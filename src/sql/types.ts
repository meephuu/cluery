/** A single SQLite cell value as sql.js returns it. */
export type SqlValue = number | string | Uint8Array | null

/** The result of one SQL statement. Statements that return no rows (CREATE, INSERT...) have no columns. */
export interface ResultSet {
  /** The statement's SQL text, trimmed. */
  sql: string
  columns: string[]
  /** Up to `maxRows` rows. */
  rows: SqlValue[][]
  /** Total number of rows the statement produced, even past `maxRows`. */
  rowCount: number
  /** True when `rows` was cut short at `maxRows`. */
  truncated: boolean
  /** Rows changed by an INSERT / UPDATE / DELETE, else 0. */
  rowsModified: number
}

export interface QueryResult {
  /** One entry per statement, in order. The UI usually shows the last one with columns. */
  results: ResultSet[]
  durationMs: number
}

export interface ColumnSchema {
  name: string
  type: string
  notNull: boolean
  primaryKey: boolean
}

export interface TableSchema {
  name: string
  columns: ColumnSchema[]
  rowCount: number
}

export type SqlErrorKind =
  /** The SQL itself failed (syntax error, missing table...). Show it to the player. */
  | 'sql'
  /** The query ran longer than the time limit and was stopped. */
  | 'timeout'
  /** The engine failed to load or crashed. Not the player's fault. */
  | 'engine'

export class SqlError extends Error {
  readonly kind: SqlErrorKind

  constructor(kind: SqlErrorKind, message: string) {
    super(message)
    this.name = 'SqlError'
    this.kind = kind
  }
}
