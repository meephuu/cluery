// Test helpers: run the SQL handler in-process (Node) behind a fake Worker.
import initSqlJs from 'sql.js'
import type { WorkerLike } from './client'
import { createRequestHandler, type RequestHandler } from './handler'
import type { SqlRequest, SqlResponse } from './protocol'

/** sql.js in Node finds its .wasm next to the JS file, so no locateFile is needed. */
export function nodeHandler(): RequestHandler {
  return createRequestHandler(() => initSqlJs())
}

export interface FakeWorker extends WorkerLike {
  terminated: boolean
  received: SqlRequest[]
  crash(message: string): void
}

/** A fake worker that answers with `handler`, or never answers when `hang(request)` is true. */
export function fakeWorker(
  handler: RequestHandler,
  hang: (request: SqlRequest) => boolean = () => false,
): FakeWorker {
  const worker: FakeWorker = {
    terminated: false,
    received: [],
    onmessage: null,
    onerror: null,
    postMessage(request) {
      worker.received.push(request)
      if (hang(request)) return
      void handler(request).then((response: SqlResponse) => {
        if (!worker.terminated) worker.onmessage?.({ data: response } as MessageEvent<SqlResponse>)
      })
    },
    terminate() {
      worker.terminated = true
    },
    crash(message) {
      worker.onerror?.({ message, preventDefault() {} } as ErrorEvent)
    },
  }
  return worker
}
