import { useCallback, useMemo, useRef, useState } from 'react'
import type { QueryResult, SqlErrorKind } from '../sql'
import { readProgress, useSaveProgress } from '../state/progress'
import { moveFrame, WINDOW_SIZE, type Frame, type Size } from './windowFrame'

export type AppId = 'records' | 'query' | 'schema'

export interface AppWindow extends Frame {
  id: AppId
  /** Filling the screen above the taskbar. Its frame is kept: restoring goes back to it. */
  maximized: boolean
  /** Tucked away in the taskbar: still open, out of sight. */
  minimized: boolean
}

/** The window the player is working in: the topmost one that isn't minimized. */
export function frontWindow(windows: AppWindow[]): AppWindow | undefined {
  return windows.findLast((w) => !w.minimized)
}

/** `ws` with `id` on top and out of the taskbar. */
function raise(ws: AppWindow[], id: AppId): AppWindow[] {
  const w = ws.find((x) => x.id === id)
  if (!w || (ws.at(-1)?.id === id && !w.minimized)) return ws
  return [...ws.filter((x) => x.id !== id), { ...w, minimized: false }]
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

/**
 * The desktop's state. It lives in the desk so the desk hologram mirrors what is open up close, and is saved
 * with the progress of the case `caseId`. Query results are not: the player runs the query again. Windows saved
 * on a bigger screen are brought back within reach on this one (`screen`).
 */
export function useDesktop(caseId?: string, screen: Size = { width: 1600, height: 900 }) {
  const [saved] = useState(() => readProgress(caseId).desktop)
  const [selected, setSelected] = useState<AppId | null>(null)
  /** Open windows, back to front. */
  const [windows, setWindows] = useState<AppWindow[]>(() =>
    (saved?.windows ?? []).map((w) => ({ ...w, ...moveFrame(w, 0, 0, screen) })),
  )
  /** Where each closed window was, so it reopens there at the same size, as a real desktop does. */
  const lastSeen = useRef<Partial<Record<AppId, AppWindow>>>({})
  /** The organisation the Records Request app shows, or null for the first. */
  const [recordsSource, setRecordsSource] = useState(saved?.recordsSource ?? null)
  /** The table the Schema Viewer shows, or null for the first on file. */
  const [schemaTable, setSchemaTable] = useState(saved?.schemaTable ?? null)
  /** The Query Terminal's text and its last run: kept when its window closes. */
  const [queryText, setQueryText] = useState(saved?.queryText ?? STARTING_QUERY)
  const [queryRun, setQueryRun] = useState<QueryRun | null>(null)
  /** The warrant application open in Records Request, by checkpoint objective id. */
  const [warrantOpen, setWarrantOpen] = useState<string | null>(null)
  /** What the player has typed on each warrant application: kept when it closes. */
  const [warrantDrafts, setWarrantDrafts] = useState<Record<string, string>>(
    saved?.warrantDrafts ?? {},
  )
  /** A warrant just granted, shown over the desktop until the player files it. */
  const [warrantShown, setWarrantShown] = useState<string | null>(null)
  const setWarrantDraft = useCallback(
    (id: string, text: string) => setWarrantDrafts((d) => ({ ...d, [id]: text })),
    [],
  )
  const progress = useMemo(
    () => ({ windows, recordsSource, schemaTable, queryText, warrantDrafts }),
    [windows, recordsSource, schemaTable, queryText, warrantDrafts],
  )
  useSaveProgress(caseId, 'desktop', progress)

  /** Brings a window to the front, out of the taskbar if it was minimized. */
  const focus = useCallback((id: AppId) => setWindows((ws) => raise(ws, id)), [])
  const open = useCallback((id: AppId) => {
    setWindows((ws) => {
      if (ws.some((x) => x.id === id)) return raise(ws, id)
      const last = lastSeen.current[id]
      if (last) return [...ws, { ...last, minimized: false }]
      // The first time, cascade from just right of the icons, clear of the put-down tab.
      const step = ws.length * 28
      return [
        ...ws,
        { id, x: 190 + step, y: 72 + step, ...WINDOW_SIZE[id], maximized: false, minimized: false },
      ]
    })
  }, [])
  /** Tucks a window into the taskbar. */
  const minimize = useCallback((id: AppId) => {
    setWindows((ws) => ws.map((w) => (w.id === id ? { ...w, minimized: true } : w)))
  }, [])
  const close = useCallback((id: AppId) => {
    setWindows((ws) => {
      const w = ws.find((x) => x.id === id)
      if (w) lastSeen.current[id] = w
      return ws.filter((x) => x.id !== id)
    })
  }, [])
  /** Moves, resizes, maximizes or restores a window. */
  const place = useCallback((id: AppId, change: Partial<Omit<AppWindow, 'id'>>) => {
    setWindows((ws) => ws.map((w) => (w.id === id ? { ...w, ...change } : w)))
  }, [])

  return {
    selected,
    setSelected,
    windows,
    open,
    close,
    minimize,
    focus,
    place,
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
