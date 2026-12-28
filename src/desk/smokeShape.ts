// The shape of the smoke rising from the cigarette on the desk.

/** How far the smoke rises, in scene units. */
export const RISE = 150

/**
 * Where one thread of the smoke is at a height (0 at the ember, 1 where it is gone), `t` seconds in: how far
 * to the side, in scene units. The threads (`thread` 0 to 1) start together and drift apart into a thin sheet
 * that folds over itself, as smoke in a still room does.
 */
export function drift(height: number, thread: number, t: number): number {
  const up = height * 5.2 - t * 0.85
  const spread = height ** 1.5
  const sway = Math.sin(up + 0.6 * Math.sin(t * 0.31)) * 13 + Math.sin(up * 2.1 + 1.7 + t * 0.2) * 5
  const fold = Math.sin(up * 0.9 + 2.2 + t * 0.17) * 15 + 3
  return spread * (sway + (thread - 0.5) * fold) + height * 10
}

/** How thick the smoke is at a height: it gathers just above the ember and thins out to nothing. */
export function density(height: number): number {
  return Math.min(1, height * 14) * (1 - height) ** 1.6
}
