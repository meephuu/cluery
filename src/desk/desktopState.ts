import { useCallback, useState } from 'react'
import type { QueryResult, SqlErrorKind } from '../sql'

export type AppId = 'records' | 'query' | 'schema'

export interface AppWindow {
  id: AppId
  x: number
  y: number
}

/** The Query Terminal's last run. */
export type QueryRun =
  | { status: 'running' }
  | { status: 'done'; result: QueryResult }
  | { status: 'failed'; kind: SqlErrorKind; message: string }
  /** The player's changes were undone. */
  | { status: 'restored' }

/** What the Query Terminal holds when the player first opens it. */
export const STARTING_QUERY = 'SELECT *\nFROM persons_of_interest;'

/** The desktop's state. It lives in the desk so the desk hologram mirrors what is open up close. */
export function useDesktop() {
  const [selected, setSelected] = useState<AppId | null>(null)
  /** Open windows, back to front. */
  const [windows, setWindows] = useState<AppWindow[]>([])
  /** The organisation the Records Request app shows, or null for the first. */
  const [recordsSource, setRecordsSource] = useState<string | null>(null)
  /** The table the Schema Viewer shows, or null for the first on file. */
  const [schemaTable, setSchemaTable] = useState<string | null>(null)
  /** The Query Terminal's text and its last run: kept when its window closes. */
  const [queryText, setQueryText] = useState(STARTING_QUERY)
  const [queryRun, setQueryRun] = useState<QueryRun | null>(null)
  /** The warrant application open in Records Request, by checkpoint objective id. */
  const [warrantOpen, setWarrantOpen] = useState<string | null>(null)
  /** What the player has typed on each warrant application: kept when it closes. */
  const [warrantDrafts, setWarrantDrafts] = useState<Record<string, string>>({})
  /** A warrant just granted, shown over the desktop until the player files it. */
  const [warrantShown, setWarrantShown] = useState<string | null>(null)
  const setWarrantDraft = useCallback(
    (id: string, text: string) => setWarrantDrafts((d) => ({ ...d, [id]: text })),
    [],
  )

  const focus = useCallback((id: AppId) => {
    setWindows((ws) => {
      const w = ws.find((x) => x.id === id)
      return w && ws.at(-1)?.id !== id ? [...ws.filter((x) => x.id !== id), w] : ws
    })
  }, [])
  const open = useCallback((id: AppId) => {
    setWindows((ws) => {
      const w = ws.find((x) => x.id === id)
      if (w) return [...ws.filter((x) => x.id !== id), w]
      // Cascade from just right of the icons, as a real desktop does, clear of the put-down tab.
      const step = ws.length * 28
      return [...ws, { id, x: 190 + step, y: 72 + step }]
    })
  }, [])
  const close = useCallback((id: AppId) => setWindows((ws) => ws.filter((x) => x.id !== id)), [])
  const move = useCallback((id: AppId, x: number, y: number) => {
    setWindows((ws) => ws.map((w) => (w.id === id ? { ...w, x, y } : w)))
  }, [])

  return {
    selected,
    setSelected,
    windows,
    open,
    close,
    focus,
    move,
    recordsSource,
    setRecordsSource,
    schemaTable,
    setSchemaTable,
    queryText,
    setQueryText,
    queryRun,
    setQueryRun,
    warrantOpen,
    setWarrantOpen,
    warrantDrafts,
    setWarrantDraft,
    warrantShown,
    setWarrantShown,
  }
}

export type DesktopState = ReturnType<typeof useDesktop>
