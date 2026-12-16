// Pure SQL operations on a sql.js Database. No worker or DOM code here, so it can be unit-tested in Node.
import type { Database } from 'sql.js'
import type { QueryResult, ResultSet, TableSchema } from './types'

/** Run a script (e.g. a table's CREATE TABLE + INSERTs) and discard any rows. */
export function runScript(db: Database, sql: string): void {
  db.exec(sql)
}

/** Run one or more statements and collect their results, keeping at most `maxRows` rows each. */
export function runQuery(db: Database, sql: string, maxRows: number): QueryResult {
  const started = performance.now()
  const results: ResultSet[] = []

  for (const stmt of db.iterateStatements(sql)) {
    try {
      const columns = stmt.getColumnNames()
      const rows: ResultSet['rows'] = []
      let rowCount = 0
      while (stmt.step()) {
        rowCount++
        if (rows.length < maxRows) rows.push(stmt.get())
      }
      results.push({
        sql: (stmt.getSQL() ?? '').trim(),
        columns,
        rows,
        rowCount,
        truncated: rowCount > rows.length,
        rowsModified: columns.length === 0 ? db.getRowsModified() : 0,
      })
    } finally {
      stmt.free()
    }
  }

  return { results, durationMs: performance.now() - started }
}

/** List user tables with their columns and row counts, sorted by name. */
export function readSchema(db: Database): TableSchema[] {
  const tables = db.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  )
  const names = (tables[0]?.values ?? []).map((row) => String(row[0]))

  return names.map((name) => {
    const quoted = `"${name.replaceAll('"', '""')}"`
    const info = db.exec(`PRAGMA table_info(${quoted})`)[0]
    const columns = (info?.values ?? []).map((row) => ({
      // table_info columns: cid, name, type, notnull, dflt_value, pk
      name: String(row[1]),
      type: String(row[2] ?? ''),
      notNull: row[3] === 1,
      primaryKey: Number(row[5]) > 0,
    }))
    const count = db.exec(`SELECT COUNT(*) FROM ${quoted}`)[0]
    return { name, columns, rowCount: Number(count?.values[0]?.[0] ?? 0) }
  })
}
