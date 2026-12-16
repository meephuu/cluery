/// <reference lib="webworker" />
// Runs SQLite (sql.js) off the main thread so long queries never freeze the desk.
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { createRequestHandler } from './handler'
import type { SqlRequest } from './protocol'

const handle = createRequestHandler(() => initSqlJs({ locateFile: () => wasmUrl }))

self.onmessage = async (event: MessageEvent<SqlRequest>) => {
  self.postMessage(await handle(event.data))
}
