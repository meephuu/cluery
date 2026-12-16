// @vitest-environment node
import initSqlJs, { type Database } from 'sql.js'
import { beforeEach, describe, expect, it } from 'vitest'
import { readSchema, runQuery, runScript } from './engine'

const SUSPECTS = `
CREATE TABLE suspects (id INTEGER PRIMARY KEY, name TEXT NOT NULL, plate TEXT, age INTEGER);
INSERT INTO suspects (name, plate, age) VALUES
  ('Arthur Penn', 'ASH-4471', 52),
  ('Vera Lisle', 'ASH-1180', 34),
  ('Mo Kaplan', NULL, 41);
`

let db: Database

beforeEach(async () => {
  const SQL = await initSqlJs()
  db = new SQL.Database()
  runScript(db, SUSPECTS)
})

describe('runQuery', () => {
  it('returns columns and rows', () => {
    const { results } = runQuery(
      db,
      'SELECT name, age FROM suspects WHERE age > 40 ORDER BY age',
      100,
    )
    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      columns: ['name', 'age'],
      rows: [
        ['Mo Kaplan', 41],
        ['Arthur Penn', 52],
      ],
      rowCount: 2,
      truncated: false,
    })
  })

  it('keeps NULLs', () => {
    const { results } = runQuery(db, "SELECT plate FROM suspects WHERE name = 'Mo Kaplan'", 100)
    expect(results[0].rows).toEqual([[null]])
  })

  it('cuts rows at maxRows but still counts them all', () => {
    const { results } = runQuery(db, 'SELECT * FROM suspects', 2)
    expect(results[0].rows).toHaveLength(2)
    expect(results[0].rowCount).toBe(3)
    expect(results[0].truncated).toBe(true)
  })

  it('returns one result per statement, with rowsModified for writes', () => {
    const { results } = runQuery(
      db,
      'UPDATE suspects SET age = age + 1 WHERE age < 50; SELECT COUNT(*) AS n FROM suspects',
      100,
    )
    expect(results).toHaveLength(2)
    expect(results[0]).toMatchObject({ columns: [], rowsModified: 2 })
    expect(results[1]).toMatchObject({ columns: ['n'], rows: [[3]] })
  })

  it('throws SQLite errors', () => {
    expect(() => runQuery(db, 'SELECT plate_no FROM suspects', 100)).toThrow(/no such column/)
    expect(() => runQuery(db, 'SELEC * FROM suspects', 100)).toThrow(/syntax error/)
  })

  it('returns no results for empty input', () => {
    expect(runQuery(db, '  ', 100).results).toEqual([])
  })
})

describe('readSchema', () => {
  it('lists tables, columns and row counts', () => {
    runScript(
      db,
      'CREATE TABLE "calls" (caller TEXT, callee TEXT, at TEXT); INSERT INTO calls VALUES (1,2,3);',
    )
    const schema = readSchema(db)
    expect(schema.map((t) => t.name)).toEqual(['calls', 'suspects'])
    const suspects = schema[1]
    expect(suspects.rowCount).toBe(3)
    expect(suspects.columns[0]).toEqual({
      name: 'id',
      type: 'INTEGER',
      notNull: false,
      primaryKey: true,
    })
    expect(suspects.columns[1]).toMatchObject({ name: 'name', type: 'TEXT', notNull: true })
  })
})
