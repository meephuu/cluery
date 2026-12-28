import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** What the game remembers about the player, whatever the case. */
interface PlayerStore {
  /** They have read the chief's welcome memo (how to play) and put it down. */
  welcomed: boolean
  /** On a phone, they chose to play anyway. */
  smallScreenOk: boolean
  /** The case they took out of the archive, and the week (see `weekNumber` in src/case/load.ts) it is good for. */
  chosen?: { caseId: string; week: number }
}

export const usePlayerStore = create<PlayerStore>()(
  persist((): PlayerStore => ({ welcomed: false, smallScreenOk: false }), {
    name: 'cluery:player',
    version: 1,
  }),
)
