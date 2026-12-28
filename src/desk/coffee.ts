// The shape of the coffee in the mug, seen from straight above, in the mug's own units (props.tsx). The mug is
// a cylinder: its floor looks only a little smaller than its rim, because it is further away.

export const MUG = { x: 95, y: 95, rim: 84, inside: 79, floor: 67 } as const

/** How full the mug is when the last of the floor is covered. Below that the coffee is only a puddle. */
const FLOOR_COVERED = 0.35
/** The surface of a full mug: just under the rim. */
const FULL = 77

/**
 * The last of the coffee: a puddle that has run to the right wall. Each point is where its edge lies, and the
 * direction (degrees, 0 = right, 90 = down) in which it spreads until it meets the wall.
 */
const PUDDLE: [x: number, y: number, to: number][] = [
  [51, 50, 226],
  [60, 41, 237],
  [76, 34, 252],
  [100, 32, 275],
  [124, 37, 297],
  [139, 48, 313],
  [151, 63, 331],
  [159, 83, 350],
  [161, 104, 368],
  [157, 121, 384],
  [148, 132, 395],
  [141, 127, 411],
  [136, 117, 427],
  [121, 111, 443],
  [107, 106, 459],
  [104, 99, 475],
  [108, 88, 490],
  [108, 77, 506],
  [100, 69, 522],
  [84, 65, 538],
  [66, 62, 554],
  [55, 57, 570],
]

/** How high the coffee stands: 0 as long as it lies on the floor, 1 when the mug is full. */
export function coffeeHeight(level: number): number {
  return Math.min(1, Math.max(0, (level - FLOOR_COVERED) / (1 - FLOOR_COVERED)))
}

/** How wide the mug is, as it looks from above, at the height of the coffee. */
export function surfaceRadius(level: number): number {
  return MUG.floor + (FULL - MUG.floor) * coffeeHeight(level)
}

/** The outline of the coffee at `level` (0 dregs, 1 full), as an SVG path. */
export function coffeePath(level: number): string {
  const spread = Math.min(1, Math.max(0, level / FLOOR_COVERED))
  const r = surfaceRadius(level)
  const at = PUDDLE.map(([x, y, to]) => {
    const a = (to * Math.PI) / 180
    return {
      x: x + (MUG.x + r * Math.cos(a) - x) * spread,
      y: y + (MUG.y + r * Math.sin(a) - y) * spread,
    }
  })
  // A smooth closed curve through all of them (Catmull-Rom).
  const n = at.length
  const f = (v: number) => v.toFixed(2)
  let d = `M${f(at[0]!.x)} ${f(at[0]!.y)}`
  for (let i = 0; i < n; i++) {
    const [p, a, b, q] = [at[(i + n - 1) % n]!, at[i]!, at[(i + 1) % n]!, at[(i + 2) % n]!]
    d += `C${f(a.x + (b.x - p.x) / 6)} ${f(a.y + (b.y - p.y) / 6)} ${f(b.x - (q.x - a.x) / 6)} ${f(b.y - (q.y - a.y) / 6)} ${f(b.x)} ${f(b.y)}`
  }
  return `${d}Z`
}
