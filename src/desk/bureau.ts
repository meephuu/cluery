// Names and dates as the bureau's forms print them.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** `2027-01-04` as `4 January 2027`; drafts have no date yet. */
export function longDate(date: string | null): string {
  if (!date) return 'Undated'
  const [y, m, d] = date.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** Who assigns every case and reads every report (WORLD.md). */
export const ASSIGNED_BY = 'Bureau Chief D. Vane'

/** The player has no name yet (see WORLD.md), so forms carry their agent number. */
export const AGENT = 'A-1147'
