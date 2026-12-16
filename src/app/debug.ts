// Open the game with ?debug to get `window.__cluery` in the console (and in e2e tests).
// Loaded lazily, so normal visits don't download the SQL engine early.
import type * as Sql from '../sql'

declare global {
  interface Window {
    __cluery?: { sql: typeof Sql }
  }
}

export async function installDebugTools(): Promise<void> {
  if (!new URLSearchParams(window.location.search).has('debug')) return
  window.__cluery = { sql: await import('../sql') }
}
