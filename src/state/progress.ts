// What the player has done on each case, kept in the browser so a reload or a closed tab loses nothing.
// It holds only facts (which tables were received, not their rows): the desk is rebuilt from them.
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware'
import type { AppWindow } from '../desk/desktopState'
import type { Box } from '../desk/layout'
import type { ReportStatus } from '../desk/reportState'
import type { Checkpoint } from '../investigation/investigation'
import { useTerminalStore } from './terminal'

export interface SavedWarrant {
  /** The source it unseals. */
  source: string
  /** When the judge signed, as the database writes times. */
  grantedAt: string
}

/** One case's progress. Each part is saved whole when it changes; a missing part has never been touched. */
export interface CaseProgress {
  desk?: {
    /** When the player opened the case file, in ms since the epoch. */
    openedAt?: number
    /** Where the folder lay when it was opened, in scene units. */
    folderFrom: Box
    folderShut: boolean
    computerOn: boolean
    notebookAt: Box
  }
  /** Time spent on the case with the game in view, in ms. */
  playedMs?: number
  investigation?: {
    /** Outside tables received, in the order they came in. */
    tables: string[]
    warrants: SavedWarrant[]
    /** Applications the court has answered, by objective id. */
    checkpoints: Partial<Record<string, Checkpoint>>
    queriesRun: number
    found?: boolean
    foundBy?: Partial<Record<string, string>>
    hintsRead?: number
  }
  report?: {
    answer: string
    signed: boolean
    status: ReportStatus
    wrong: number
    acceptedAt?: number
    gaveUpAt?: number
  }
  desktop?: {
    windows: AppWindow[]
    recordsSource: string | null
    schemaTable: string | null
    queryText: string
    warrantDrafts: Record<string, string>
  }
  /** The case's papers, bottom of the pile first. */
  paperOrder?: string[]
  /** How far each paper lies from its starting spot, in folder units. */
  paperSpots?: Record<string, { x: number; y: number }>
}

interface ProgressStore {
  cases: Partial<Record<string, CaseProgress>>
}

const KEY = 'cluery:progress'
/** Typing and dragging change the progress many times a second: writes wait this long and go together. */
const WRITE_AFTER_MS = 250

let waiting: StorageValue<ProgressStore> | undefined
let timer: ReturnType<typeof setTimeout> | undefined

/** Write what is waiting now. */
export function flushProgress() {
  clearTimeout(timer)
  timer = undefined
  if (!waiting) return
  try {
    localStorage.setItem(KEY, JSON.stringify(waiting))
  } catch {
    // Storage is full or blocked: the case still plays, it just won't be here next time.
  }
  waiting = undefined
}

const storage: PersistStorage<ProgressStore> = {
  getItem: (name) => {
    const text = localStorage.getItem(name)
    return text ? (JSON.parse(text) as StorageValue<ProgressStore>) : null
  },
  setItem: (_, value) => {
    waiting = value
    timer ??= setTimeout(flushProgress, WRITE_AFTER_MS)
  },
  removeItem: (name) => localStorage.removeItem(name),
}

export const useProgressStore = create<ProgressStore>()(
  persist((): ProgressStore => ({ cases: {} }), { name: KEY, version: 1, storage }),
)

if (typeof window !== 'undefined') {
  // Leaving the page: iPads may never bring a hidden tab back.
  window.addEventListener('pagehide', flushProgress)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushProgress()
  })
  // The game is open in another tab too: take in what it saved, so this tab doesn't write over it.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) void useProgressStore.persist.rehydrate()
  })
}

const NOTHING: CaseProgress = {}

/** A case's progress as saved so far. */
export const readProgress = (caseId: string | undefined): CaseProgress =>
  (caseId && useProgressStore.getState().cases[caseId]) || NOTHING

/** Save parts of a case's progress. */
export function saveProgress(caseId: string, change: CaseProgress) {
  useProgressStore.setState(({ cases }) => ({
    cases: { ...cases, [caseId]: { ...cases[caseId], ...change } },
  }))
}

/** Forget everything the player did on a case, its query history included. */
export function clearProgress(caseId: string) {
  useProgressStore.setState(({ cases }) => {
    const { [caseId]: _, ...rest } = cases
    return { cases: rest }
  })
  flushProgress()
  useTerminalStore.getState().forget(caseId)
}

/** Saves one part of the case's progress whenever `value` changes (memoise it) from what it began as. */
export function useSaveProgress<Part extends keyof CaseProgress>(
  caseId: string | undefined,
  part: Part,
  value: CaseProgress[Part],
) {
  const first = useRef(value)
  useEffect(() => {
    if (!caseId || value === first.current) return
    saveProgress(caseId, { [part]: value })
  }, [caseId, part, value])
}

/** How often the time on the case is saved. */
const TICK_MS = 5000

/**
 * Counts the time on a case while `running` and the game is in view. A hidden tab doesn't count, nor does
 * a computer asleep with the game open.
 */
export function usePlayClock(caseId: string | undefined, running: boolean) {
  useEffect(() => {
    if (!caseId || !running) return
    let last = performance.now()
    let inView = !document.hidden
    const count = () => {
      const now = performance.now()
      const passed = Math.min(now - last, TICK_MS * 2)
      last = now
      const saved = readProgress(caseId)
      // Started over: the time went with everything else.
      if (inView && saved.desk?.openedAt !== undefined)
        saveProgress(caseId, { playedMs: (saved.playedMs ?? 0) + passed })
      inView = !document.hidden
    }
    /** Out of view the page may be gone the next moment, so the time is written at once. */
    const leave = () => {
      count()
      flushProgress()
    }
    const tick = window.setInterval(count, TICK_MS)
    document.addEventListener('visibilitychange', leave)
    window.addEventListener('pagehide', leave)
    return () => {
      count()
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', leave)
      window.removeEventListener('pagehide', leave)
    }
  }, [caseId, running])
}
