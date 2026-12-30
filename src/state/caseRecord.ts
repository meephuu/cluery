import type { CaseProgress } from './progress'

/** How the player stands on a case, as its folder in the archive shows it. */
export interface CaseRecord {
  /** `closed`: solved. `unsolved`: the player gave up on it. */
  status: 'new' | 'open' | 'closed' | 'unsolved'
  /** Time on the case with the game in view, in ms. */
  playedMs: number | undefined
  wrong: number
  hintsRead: number
}

export function caseRecord(progress: CaseProgress | undefined): CaseRecord {
  return {
    status:
      progress?.report?.status === 'accepted'
        ? 'closed'
        : progress?.report?.status === 'unsolved'
          ? 'unsolved'
          : progress?.desk?.openedAt !== undefined
            ? 'open'
            : 'new',
    playedMs: progress?.playedMs,
    wrong: progress?.report?.wrong ?? 0,
    hintsRead: progress?.investigation?.hintsRead ?? 0,
  }
}
