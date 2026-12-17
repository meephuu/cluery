import type { CaseBundle } from '../case/types'
import type { Investigation } from '../investigation/investigation'

/**
 * The tables in the case database and their columns, for the Query Terminal's autocomplete: the bureau's
 * files and every table received, never a table the player hasn't got.
 */
export function completionSchema(
  bundle: CaseBundle | undefined,
  requests: Investigation['requests'],
): Record<string, string[]> {
  const schema: Record<string, string[]> = {}
  for (const source of bundle?.sources ?? []) {
    for (const { name } of source.tables) {
      const request = requests[name]
      if (request?.status === 'received') schema[name] = request.columns.map((c) => c.name)
    }
  }
  return schema
}

interface Token {
  /** Identifiers are lower-cased; quoted identifiers keep their case, unquoted. */
  text: string
  kind: 'word' | 'quoted' | 'string' | 'punct'
  start: number
}

/** Splits SQL into words, quoted names, strings and punctuation, skipping comments and blanks. */
function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]!
    if (/\s/.test(ch)) {
      i++
    } else if (text.startsWith('--', i)) {
      const end = text.indexOf('\n', i)
      i = end < 0 ? text.length : end
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2)
      i = end < 0 ? text.length : end + 2
    } else if (ch === "'" || ch === '"' || ch === '`' || ch === '[') {
      const close = ch === '[' ? ']' : ch
      let j = i + 1
      while (j < text.length) {
        if (text[j] === close) {
          if (close !== ']' && text[j + 1] === close) j += 2
          else break
        } else j++
      }
      const body = text.slice(i + 1, j)
      tokens.push({ text: body, kind: ch === "'" ? 'string' : 'quoted', start: i })
      i = j + 1
    } else if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][\w$]*/.exec(text.slice(i))!
      tokens.push({ text: m[0].toLowerCase(), kind: 'word', start: i })
      i += m[0].length
    } else {
      tokens.push({ text: ch, kind: 'punct', start: i })
      i++
    }
  }
  return tokens
}

/** Words that can follow a table name and are never its alias. */
const NOT_ALIAS = new Set(
  'where join left right inner outer cross full natural on using group order having limit union except intersect window set values select returning'.split(
    ' ',
  ),
)

const CURSOR = '__cluery_cursor__'

/**
 * Bare column names to suggest at `from..to` (the word being typed): the columns of the tables named in
 * that statement's FROM, JOIN or UPDATE. None where a table name goes, or when no table is named.
 */
export function columnsInScope(
  text: string,
  from: number,
  to: number,
  schema: Record<string, string[]>,
): { column: string; tables: string[] }[] {
  // The word being typed becomes a marker, so it is never read as a table and its place can be found.
  const tokens = tokenize(text.slice(0, from) + CURSOR + text.slice(to))
  const at = tokens.findIndex((t) => t.kind === 'word' && t.text === CURSOR)
  if (at < 0) return []
  let start = at
  while (start > 0 && tokens[start - 1]!.text !== ';') start--
  let end = at
  while (end < tokens.length && tokens[end]!.text !== ';') end++

  const byName = new Map(Object.keys(schema).map((t) => [t.toLowerCase(), t]))
  const named = new Set<string>()
  for (let i = start; i < end; i++) {
    const keyword = tokens[i]!
    if (keyword.kind !== 'word' || !['from', 'join', 'update', 'into'].includes(keyword.text)) {
      continue
    }
    // A table, an optional alias, and in a FROM list a comma and the next table.
    let j = i + 1
    for (;;) {
      const table = tokens[j]
      if (!table || j >= end || (table.kind !== 'word' && table.kind !== 'quoted')) break
      if (table.text === CURSOR) return []
      const real = byName.get(table.text.toLowerCase())
      if (real) named.add(real)
      j++
      if (tokens[j]?.text === 'as') j += 2
      else if (tokens[j]?.kind === 'word' && !NOT_ALIAS.has(tokens[j]!.text)) j++
      if (keyword.text !== 'from' || tokens[j]?.text !== ',') break
      j++
    }
  }

  const owners = new Map<string, string[]>()
  for (const table of named) {
    for (const column of schema[table]!) owners.set(column, [...(owners.get(column) ?? []), table])
  }
  return [...owners].map(([column, tables]) => ({ column, tables }))
}
