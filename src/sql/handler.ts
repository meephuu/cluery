// Handles SQL requests against one in-memory database. Used by the worker, and directly by tests.
import type { Database, SqlJsStatic } from 'sql.js'
import { readSchema, runQuery, runScript } from './engine'
import type { SqlRequest, SqlResponse } from './protocol'

export type RequestHandler = (request: SqlRequest) => Promise<SqlResponse>

export function createRequestHandler(loadSqlJs: () => Promise<SqlJsStatic>): RequestHandler {
  let sqlJs: Promise<SqlJsStatic> | null = null
  let db: Database | null = null

  async function getDb(): Promise<Database> {
    if (db) return db
    sqlJs ??= loadSqlJs()
    let SQL: SqlJsStatic
    try {
      SQL = await sqlJs
    } catch (error) {
      sqlJs = null // allow a retry on the next request
      throw new EngineError(`Could not load the SQL engine: ${messageOf(error)}`)
    }
    db ??= new SQL.Database()
    return db
  }

  return async (request) => {
    try {
      const database = await getDb()
      switch (request.type) {
        case 'runScript':
          runScript(database, request.sql)
          return { id: request.id, ok: true, value: null }
        case 'query':
          return {
            id: request.id,
            ok: true,
            value: runQuery(database, request.sql, request.maxRows),
          }
        case 'schema':
          return { id: request.id, ok: true, value: readSchema(database) }
        case 'reset':
          database.close()
          db = null
          await getDb()
          return { id: request.id, ok: true, value: null }
      }
    } catch (error) {
      const kind = error instanceof EngineError ? 'engine' : 'sql'
      return { id: request.id, ok: false, error: { kind, message: messageOf(error) } }
    }
  }
}

class EngineError extends Error {}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
