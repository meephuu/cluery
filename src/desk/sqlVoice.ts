import type { SqlErrorKind } from '../sql'

/** Why a case table isn't in the case database yet. */
export type MissingTable = 'unrequested' | 'locked' | 'filing'

export interface VoiceContext {
  /** Tables in the case database and their columns. */
  schema: Record<string, string[]>
  /** The case's other tables, by name, and why they aren't in the database. */
  missing: Record<string, MissingTable>
}

/** A failed query as the game tells it: a heading, a line in voice, SQLite's own words, close names. */
export interface VoicedError {
  heading: string
  line: string
  /** The engine's message, unchanged. */
  detail: string
  /** Real names close to the one that failed, best first. Empty when there are none. */
  suggestions: string[]
}

/** Built-in SQLite functions a player is likely to reach for, to catch a misspelt one. */
const FUNCTIONS = [
  'abs',
  'avg',
  'coalesce',
  'count',
  'date',
  'datetime',
  'group_concat',
  'ifnull',
  'iif',
  'instr',
  'julianday',
  'length',
  'lower',
  'ltrim',
  'max',
  'min',
  'nullif',
  'printf',
  'replace',
  'round',
  'rtrim',
  'strftime',
  'substr',
  'sum',
  'time',
  'total',
  'trim',
  'typeof',
  'unixepoch',
  'upper',
]

/**
 * Tells a failed query in the game's voice. The engine's message always comes along as `detail`, so the
 * player can still read exactly what went wrong.
 */
export function voiceError(kind: SqlErrorKind, message: string, ctx: VoiceContext): VoicedError {
  const said = (heading: string, lines: string[], suggestions: string[] = []): VoicedError => ({
    heading,
    line: pick(lines, message),
    detail: message,
    suggestions,
  })

  if (kind === 'timeout') {
    return said('STOPPED', [
      'The clerk gave up waiting. Narrow it down: a WHERE, a join condition, a LIMIT.',
      'Too many rows crossed with too many rows. The clerk went home. Narrow it down.',
    ])
  }
  if (kind === 'engine') {
    return said('ENGINE FAILURE', [
      'The terminal flickered and went dark. Not your doing. Run it again.',
    ])
  }

  const tables = Object.keys(ctx.schema)
  const allColumns = [...new Set(Object.values(ctx.schema).flat())]
  const tableNamed = (name: string) => tables.find((t) => t.toLowerCase() === name.toLowerCase())

  let m: RegExpMatchArray | null
  if ((m = message.match(/^no such column: (.+)$/i))) {
    const name = m[1]!.trim()
    const dot = name.lastIndexOf('.')
    const owner = dot > 0 ? tableNamed(name.slice(0, dot)) : undefined
    const column = dot > 0 ? name.slice(dot + 1) : name
    const pool = owner ? ctx.schema[owner]! : allColumns
    const close = closest(column, pool).map((c) => (owner ? `${name.slice(0, dot)}.${c}` : c))
    return said(
      'NO SUCH COLUMN',
      [
        'The clerk squints at your request. Nothing in these files goes by that name.',
        'You’re asking for a column nobody ever wrote down.',
      ],
      close,
    )
  }
  if ((m = message.match(/^table (\S+) has no column named (\S+)/i))) {
    const owner = tableNamed(m[1]!)
    return said(
      'NO SUCH COLUMN',
      ['That table has no column by that name. The form won’t take it.'],
      closest(m[2]!, owner ? ctx.schema[owner]! : allColumns),
    )
  }
  if ((m = message.match(/^no such table: (.+)$/i))) {
    const name = m[1]!.trim().replace(/^main\./i, '')
    const status = Object.entries(ctx.missing).find(
      ([t]) => t.toLowerCase() === name.toLowerCase(),
    )?.[1]
    if (status === 'unrequested') {
      return said('NOT ON FILE', [
        'That file’s still in somebody else’s cabinet. Ask for it in Records Request.',
      ])
    }
    if (status === 'locked') {
      return said('UNDER SEAL', [
        'Those records stay sealed until a judge signs a warrant. Find the grounds first.',
      ])
    }
    if (status === 'filing') {
      return said('ON ITS WAY', ['The clerk’s still fetching that file. Give it a moment.'])
    }
    return said(
      'NO SUCH TABLE',
      [
        'No file by that name has crossed this desk.',
        'The clerk checks every drawer. Nothing by that name.',
      ],
      closest(name, [...tables, ...Object.keys(ctx.missing)]),
    )
  }
  if ((m = message.match(/^ambiguous column name: (.+)$/i))) {
    const column = m[1]!.trim()
    const owners = tables.filter((t) =>
      ctx.schema[t]!.some((c) => c.toLowerCase() === column.toLowerCase()),
    )
    return said(
      'WHICH ONE?',
      ['More than one of your files has a column by that name. Say whose: table.column.'],
      owners.map((t) => `${t}.${column}`),
    )
  }
  if ((m = message.match(/^no such function: (.+)$/i))) {
    return said(
      'UNKNOWN PROCEDURE',
      ['The bureau’s machine doesn’t know that procedure.'],
      closest(m[1]!.trim(), FUNCTIONS),
    )
  }
  if (/^wrong number of arguments to function/i.test(message)) {
    return said('WRONG ARGUMENTS', ['That procedure takes a different number of arguments.'])
  }
  if (/^incomplete input/i.test(message)) {
    return said('UNFINISHED', ['Your request stops mid-sentence. Something’s missing at the end.'])
  }
  if (/syntax error|unrecognized token/i.test(message)) {
    return said('GARBLED', [
      'The clerk reads it twice and hands it back. Check the wording near the spot below.',
      'The form’s filled in wrong somewhere. Check your commas, quotes and brackets.',
    ])
  }
  if (/misuse of aggregate|aggregate functions are not allowed/i.test(message)) {
    return said('OUT OF ORDER', [
      'You’re totting up in the wrong place. Totals go in SELECT or HAVING, not WHERE.',
    ])
  }
  if (/do not have the same number of result columns/i.test(message)) {
    return said('MISMATCHED', [
      'The two halves don’t line up. Each side needs the same number of columns.',
    ])
  }
  if (/constraint failed/i.test(message)) {
    return said('REFUSED', ['The records won’t take that. It breaks one of the table’s rules.'])
  }
  if (/already exists/i.test(message)) {
    return said('ALREADY ON FILE', ['There’s already something on file by that name.'])
  }
  return said('ERROR', [
    'The clerk hands your request back without a word.',
    'Something in there doesn’t sit right with the records office.',
  ])
}

/** The same message always gets the same line, so it doesn't change between runs. */
function pick(lines: string[], key: string): string {
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0
  return lines[Math.abs(h) % lines.length]!
}

/** Up to three names from `pool` that look like `name`: a typo or two away, or one inside the other. */
export function closest(name: string, pool: string[]): string[] {
  const want = name.toLowerCase()
  if (!want) return []
  const scored: { name: string; score: number }[] = []
  for (const candidate of new Set(pool)) {
    const have = candidate.toLowerCase()
    if (have === want) continue
    const d = distance(want, have)
    const near = d <= Math.max(1, Math.floor(want.length / 3))
    const inside =
      Math.min(want.length, have.length) >= 3 && (have.includes(want) || want.includes(have))
    if (near || inside) scored.push({ name: candidate, score: near ? d : d + 10 })
  }
  return scored
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((s) => s.name)
}

/** Edit distance, counting a swap of two neighbouring letters as one edit. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
      }
    }
  }
  return d[a.length]![b.length]!
}
