// Closing a solved case: the timing of the CLOSED sequence and how the chief's memo writes times.

/** How long the ACCEPTED report stays up before it goes down and the folder shuts, in ms. */
export const ACCEPTED_BEAT_MS = 1700

/** From the folder starting to shut to the CLOSED stamp landing on its cover, in seconds. */
export const STAMP_AT_S = 0.8

/** From the folder starting to shut to the chief's memo sliding in, in ms. */
export const MEMO_AFTER_MS = 1700

/** The same steps with reduced motion: no slam, just enough to read each step. */
export const REDUCED = { acceptedBeatMs: 900, stampAtS: 0, memoAfterMs: 500 }

/** A time on the case as the memo writes it: `42 s`, `14 min 02 s`, `1 h 04 min`. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (h > 0) return `${h} h ${pad(m)} min`
  if (m > 0) return `${m} min ${pad(s)} s`
  return `${s} s`
}

/** A clock time on the player's own clock, 24-hour: `09:41`. */
export function clockTime(at: number): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
