import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** How many queries each case keeps. */
export const HISTORY_LIMIT = 50

interface TerminalStore {
  /** Name suggestions while typing in the Query Terminal. On by default. */
  suggestions: boolean
  setSuggestions(on: boolean): void
  /** Queries run, per case id, newest first, no repeats. */
  history: Record<string, string[]>
  /** Keep a query in the case's history (moving it to the top if it's there already). */
  remember(caseId: string, query: string): void
  /** Drop a case's history: the player starts it over. */
  forget(caseId: string): void
}

/** The Query Terminal's saved state: the suggestions setting and each case's query history. */
export const useTerminalStore = create<TerminalStore>()(
  persist(
    (set) => ({
      suggestions: true,
      setSuggestions: (suggestions) => set({ suggestions }),
      history: {},
      remember: (caseId, query) => {
        const text = query.trim()
        if (!text) return
        set(({ history }) => {
          const kept = (history[caseId] ?? []).filter((q) => q !== text)
          return { history: { ...history, [caseId]: [text, ...kept].slice(0, HISTORY_LIMIT) } }
        })
      },
      forget: (caseId) =>
        set(({ history }) => {
          const { [caseId]: _, ...rest } = history
          return { history: rest }
        }),
    }),
    { name: 'cluery:terminal', version: 1 },
  ),
)

const NONE: string[] = []

/** A case's query history, newest first. */
export const useQueryHistory = (caseId: string | undefined) =>
  useTerminalStore((s) => (caseId ? (s.history[caseId] ?? NONE) : NONE))
