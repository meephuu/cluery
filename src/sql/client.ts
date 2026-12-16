// Main-thread API for the in-browser SQL engine. The game talks to SQL only through this.
import type { SqlRequest, SqlRequestBody, SqlResponse, SqlResponseValue } from './protocol'
import { SqlError, type QueryResult, type TableSchema } from './types'

/** The parts of a Worker the client uses, so tests can pass a fake. */
export interface WorkerLike {
  postMessage(message: SqlRequest): void
  terminate(): void
  onmessage: ((event: MessageEvent<SqlResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

export interface SqlClientOptions {
  /** Creates the worker. Defaults to the real SQL worker. */
  createWorker?: () => WorkerLike
  /** A query running longer than this is stopped. Default 5000 ms. */
  queryTimeoutMs?: number
  /** Rows kept per result set. Default 1000. */
  maxRows?: number
}

export interface QueryOptions {
  maxRows?: number
  timeoutMs?: number
}

export interface SqlClient {
  /**
   * Run a script, e.g. a requested table's CREATE TABLE + INSERTs. Remembered, so `restore()` and
   * crash recovery can replay it.
   */
  runScript(sql: string): Promise<void>
  /** Run the player's SQL. Rejects with a SqlError ('sql', 'timeout' or 'engine'). */
  query(sql: string, options?: QueryOptions): Promise<QueryResult>
  /** Tables, columns and row counts currently in the database. */
  schema(): Promise<TableSchema[]>
  /** Undo the player's changes: back to exactly the scripts loaded so far. */
  restore(): Promise<void>
  /** Wipe everything, including loaded scripts (e.g. when opening a different case). */
  reset(): Promise<void>
  /** Stop the worker. The client can't be used afterwards. */
  dispose(): void
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: SqlError) => void
  timer?: ReturnType<typeof setTimeout>
}

function createDefaultWorker(): WorkerLike {
  return new Worker(new URL('./sql.worker.ts', import.meta.url), {
    type: 'module',
    name: 'cluery-sql',
  }) as unknown as WorkerLike
}

export function createSqlClient(options: SqlClientOptions = {}): SqlClient {
  const createWorker = options.createWorker ?? createDefaultWorker
  const defaultTimeout = options.queryTimeoutMs ?? 5000
  const defaultMaxRows = options.maxRows ?? 1000

  const scripts: string[] = []
  const pending = new Map<number, Pending>()
  let nextId = 1
  let disposed = false
  let worker = startWorker()

  function startWorker(): WorkerLike {
    const w = createWorker()
    w.onmessage = (event) => settle(event.data)
    w.onerror = (event) => {
      event.preventDefault?.()
      restart(new SqlError('engine', `The SQL engine crashed: ${event.message || 'unknown error'}`))
    }
    return w
  }

  function settle(response: SqlResponse) {
    const entry = pending.get(response.id)
    if (!entry) return
    pending.delete(response.id)
    clearTimeout(entry.timer)
    if (response.ok) entry.resolve(response.value)
    else entry.reject(new SqlError(response.error.kind, response.error.message))
  }

  /** Kill the worker, fail everything in flight, start a fresh one and replay loaded scripts. */
  function restart(reason: SqlError) {
    worker.terminate()
    const inFlight = [...pending.values()]
    pending.clear()
    for (const entry of inFlight) {
      clearTimeout(entry.timer)
      entry.reject(reason)
    }
    worker = startWorker()
    // Posted synchronously, so they run before anything the caller sends next.
    for (const sql of scripts) void send({ type: 'runScript', sql }).catch(() => {})
  }

  function send<T extends SqlRequestBody['type']>(
    body: Extract<SqlRequestBody, { type: T }>,
    timeoutMs?: number,
  ): Promise<SqlResponseValue[T]> {
    if (disposed) return Promise.reject(new SqlError('engine', 'The SQL client was disposed.'))
    const id = nextId++
    return new Promise<SqlResponseValue[T]>((resolve, reject) => {
      const entry: Pending = { resolve: resolve as (value: unknown) => void, reject }
      if (timeoutMs !== undefined) {
        entry.timer = setTimeout(() => {
          restart(
            new SqlError(
              'timeout',
              `The query took longer than ${Math.round(timeoutMs / 1000)} seconds and was stopped.`,
            ),
          )
        }, timeoutMs)
      }
      pending.set(id, entry)
      worker.postMessage({ ...body, id })
    })
  }

  return {
    async runScript(sql) {
      await send({ type: 'runScript', sql })
      scripts.push(sql)
    },
    query(sql, queryOptions = {}) {
      return send(
        { type: 'query', sql, maxRows: queryOptions.maxRows ?? defaultMaxRows },
        queryOptions.timeoutMs ?? defaultTimeout,
      )
    },
    schema() {
      return send({ type: 'schema' })
    },
    async restore() {
      await send({ type: 'reset' })
      for (const sql of scripts) await send({ type: 'runScript', sql })
    },
    async reset() {
      scripts.length = 0
      await send({ type: 'reset' })
    },
    dispose() {
      if (disposed) return
      disposed = true
      worker.terminate()
      for (const entry of pending.values()) {
        clearTimeout(entry.timer)
        entry.reject(new SqlError('engine', 'The SQL client was disposed.'))
      }
      pending.clear()
    },
  }
}
