import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** What the game remembers about the player, whatever the case. */
interface PlayerStore {
  /** They have read the chief's welcome memo (how to play) and put it down. */
  welcomed: boolean
  /** On a phone, they chose to play anyway. */
  smallScreenOk: boolean
}

export const usePlayerStore = create<PlayerStore>()(
  persist((): PlayerStore => ({ welcomed: false, smallScreenOk: false }), {
    name: 'cluery:player',
    version: 1,
  }),
)
