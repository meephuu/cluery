// The coffee mug's pictures (scripts/art/mug.py): one for each height of the coffee, four to a row in one file.

/** How full the mug is in each picture. Keep in step with LEVELS in scripts/art/mug.py. */
export const LEVELS = [
  0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.25, 0.3, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.93, 1,
]
const COLUMNS = 4
const ROWS = LEVELS.length / COLUMNS

/** Which picture shows `level` (0 dregs, 1 full). Between two of them: 2.5 is halfway from the third to the fourth. */
export function pictureAt(level: number): number {
  const last = LEVELS.length - 1
  if (level <= 0) return 0
  const next = LEVELS.findIndex((l) => l >= level)
  if (next === -1) return last
  const [from, to] = [LEVELS[next - 1]!, LEVELS[next]!]
  return next - 1 + (level - from) / (to - from)
}

/** The CSS background position of a picture in the file, drawn at `SHEET_SIZE`. */
export function pictureSpot(picture: number): string {
  const i = Math.min(Math.max(picture, 0), LEVELS.length - 1)
  return `${((i % COLUMNS) / (COLUMNS - 1)) * 100}% ${(Math.floor(i / COLUMNS) / (ROWS - 1)) * 100}%`
}

export const SHEET_SIZE = `${COLUMNS * 100}% ${ROWS * 100}%`
