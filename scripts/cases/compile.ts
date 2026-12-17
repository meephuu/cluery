// Compile and validate handwritten cases: cases/<folder>/ -> CaseBundle + schedule.
// Every check in docs/CASE_FORMAT.md "What the validator checks" lives here, so a case that builds is a
// case that validates. Plain answers are read from solution.md, hashed, and never put in a bundle.
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { parse as parseYaml } from 'yaml'
import {
  CASE_FORMAT_VERSION,
  type CaseBundle,
  type CaseObjective,
  type CaseSource,
  type CaseTable,
  type EvidenceItem,
  type Schedule,
} from '../../src/case/types.ts'
import { hashAnswer, normaliseAnswer } from '../../src/lib/answers.ts'
import {
  REGULAR_ORGANISATIONS,
  REGULAR_TABLE_NAMES,
  directoryOrder,
} from '../../src/world/organisations.ts'
import {
  CASE_FOLDER,
  DATA_FILE,
  EVIDENCE_FILE,
  caseYamlSchema,
  solutionFrontMatterSchema,
  zodMessages,
  type CaseYaml,
} from './schema.ts'

export interface Issue {
  /** Case folder name, or `cases` for issues across cases. */
  case: string
  level: 'error' | 'warning'
  message: string
}

/** An evidence image to copy next to the bundle. `to` is relative to the output folder. */
export interface Asset {
  from: string
  to: string
}

export interface CompiledCase {
  folder: string
  bundle: CaseBundle
  assets: Asset[]
}

export interface CompileResult {
  /** Cases without errors. */
  cases: CompiledCase[]
  schedule: Schedule
  issues: Issue[]
}

export interface CompileOptions {
  /** Include `draft-*` folders (the dev server does; production builds don't). */
  includeDrafts?: boolean
  /** Compile only these folders (`cases:validate <folder>`). */
  only?: string[]
}

export const MIN_ROWS = 50
export const MAX_ROWS = 500

/** Stand-in data for regular tables a case doesn't supply (scripts/world/filler.ts writes it). */
export const FILLER_DIR = path.resolve(import.meta.dirname, '../../world/filler')

let sqlJs: Promise<SqlJsStatic> | undefined

function loadSqlJs(): Promise<SqlJsStatic> {
  sqlJs ??= initSqlJs()
  return sqlJs
}

/** Folders under `casesDir` that hold cases: everything except `_template` and other `_`/`.` names. */
export async function listCaseFolders(casesDir: string): Promise<string[]> {
  if (!existsSync(casesDir)) return []
  const entries = await readdir(casesDir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory() && !/^[_.]/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
}

export async function compileCases(
  casesDir: string,
  options: CompileOptions = {},
): Promise<CompileResult> {
  const issues: Issue[] = []
  const cases: CompiledCase[] = []
  let folders = await listCaseFolders(casesDir)
  if (options.only) folders = folders.filter((folder) => options.only!.includes(folder))
  if (!options.includeDrafts && !options.only) {
    folders = folders.filter((folder) => !folder.startsWith('draft-'))
  }

  for (const folder of folders) {
    const result = await compileCase(path.join(casesDir, folder))
    issues.push(...result.issues)
    if (result.compiled) cases.push(result.compiled)
  }

  issues.push(...checkAcrossCases(cases))
  const failed = new Set(issues.filter((i) => i.level === 'error').map((i) => i.case))
  const ok = cases.filter((c) => !failed.has(c.folder))

  return { cases: ok, schedule: buildSchedule(ok), issues }
}

function buildSchedule(cases: CompiledCase[]): Schedule {
  const entries = cases.map(({ bundle }) => ({
    id: bundle.id,
    number: bundle.number,
    date: bundle.date,
    title: bundle.title,
    difficulty: bundle.difficulty,
    tagline: bundle.tagline,
  }))
  // Scheduled cases by date, then drafts by number.
  entries.sort((a, b) =>
    a.date && b.date
      ? a.date.localeCompare(b.date)
      : a.date
        ? -1
        : b.date
          ? 1
          : a.number - b.number,
  )
  return { formatVersion: CASE_FORMAT_VERSION, cases: entries }
}

function checkAcrossCases(cases: CompiledCase[]): Issue[] {
  const issues: Issue[] = []
  const seen = (key: (c: CaseBundle) => string | number | null, what: string) => {
    const first = new Map<string | number, string>()
    for (const { folder, bundle } of cases) {
      const value = key(bundle)
      if (value === null) continue
      const other = first.get(value)
      if (other) {
        issues.push({
          case: folder,
          level: 'error',
          message: `${what} ${value} is also used by ${other}`,
        })
      } else first.set(value, folder)
    }
  }
  seen((b) => b.id, 'id')
  seen((b) => b.number, 'case number')
  seen((b) => b.date, 'date')

  const dates = cases
    .map((c) => c.bundle.date)
    .filter((date): date is string => date !== null)
    .sort()
  for (let i = 1; i < dates.length; i++) {
    const gap = (Date.parse(dates[i]!) - Date.parse(dates[i - 1]!)) / 86_400_000 - 1
    if (gap > 0) {
      issues.push({
        case: 'cases',
        level: 'warning',
        message: `schedule gap: no case for ${gap} day(s) between ${dates[i - 1]} and ${dates[i]}`,
      })
    }
  }
  return issues
}

/** Read text with Windows line endings turned into \n. */
async function readText(file: string): Promise<string> {
  return (await readFile(file, 'utf8')).replace(/\r\n?/g, '\n')
}

/** Split `---\nyaml\n---\nbody`. `data` is undefined when there is no front matter. */
export function splitFrontMatter(text: string): { data: unknown; body: string } {
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text)
  if (!match) return { data: undefined, body: text }
  return { data: parseYaml(match[1]!) ?? {}, body: text.slice(match[0].length) }
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

interface CaseCompile {
  compiled?: CompiledCase
  issues: Issue[]
}

/** Compile one case folder. Returns no bundle when the case has errors. */
export async function compileCase(dir: string): Promise<CaseCompile> {
  const folder = path.basename(dir)
  const issues: Issue[] = []
  const error = (message: string) => issues.push({ case: folder, level: 'error', message })
  const warn = (message: string) => issues.push({ case: folder, level: 'warning', message })
  const done = (): CaseCompile => ({ issues })

  const folderMatch = CASE_FOLDER.exec(folder)
  if (!folderMatch) {
    error('folder name must be YYYY-MM-DD-<id> or draft-<id>')
    return done()
  }
  const [, folderDate, folderSlug] = folderMatch

  // case.yaml
  const yamlFile = path.join(dir, 'case.yaml')
  if (!existsSync(yamlFile)) {
    error('missing case.yaml')
    return done()
  }
  let rawYaml: unknown
  try {
    rawYaml = parseYaml(await readText(yamlFile))
  } catch (e) {
    error(`case.yaml is not valid YAML: ${(e as Error).message}`)
    return done()
  }
  const parsed = caseYamlSchema.safeParse(rawYaml)
  if (!parsed.success) {
    for (const message of zodMessages(parsed.error)) error(`case.yaml: ${message}`)
    return done()
  }
  const meta = parsed.data

  if (meta.id !== folderSlug) error(`id "${meta.id}" must match the folder name ("${folderSlug}")`)
  if (folderDate && meta.date !== folderDate) {
    error(`date must be ${folderDate}, the date in the folder name`)
  }
  if (!folderDate && meta.date) error('a draft has no date: rename the folder to schedule it')
  if (meta.date && Number.isNaN(Date.parse(meta.date)))
    error(`date ${meta.date} is not a real date`)

  checkStructure(meta, error, warn)

  // briefing.md
  const briefingFile = path.join(dir, 'briefing.md')
  const briefing = existsSync(briefingFile) ? (await readText(briefingFile)).trim() : ''
  if (!briefing) error('briefing.md is missing or empty')

  const { evidence, assets } = await readEvidence(dir, meta.id, error, warn)
  const tables = await readTables(dir, meta, error)
  const answers = await readAnswers(dir, meta, error)
  const queries = await readSolutionQueries(dir, meta, error)

  if (issues.some((i) => i.level === 'error')) return done()

  // SQL: every table loads on its own, then every objective is solvable with an answer that matches.
  const SQL = await loadSqlJs()
  checkTables(SQL, meta, tables, error, warn)
  if (issues.some((i) => i.level === 'error')) return done()
  checkSolutions(SQL, meta, tables, queries, answers, error)
  if (issues.some((i) => i.level === 'error')) return done()
  const sources = await buildSources(SQL, meta, tables, error)
  if (issues.some((i) => i.level === 'error')) return done()

  const objectives: CaseObjective[] = []
  for (const objective of meta.objectives) {
    const hashes = await Promise.all(
      answers.get(objective.id)!.map((normalised) => hashAnswer(meta.id, objective.id, normalised)),
    )
    objectives.push({
      id: objective.id,
      prompt: objective.prompt,
      accept: objective.accept,
      answerHashes: [...new Set(hashes)],
      unlocks: objective.unlocks,
    })
  }

  const bundle: CaseBundle = {
    formatVersion: CASE_FORMAT_VERSION,
    id: meta.id,
    number: meta.number,
    date: meta.date ?? null,
    title: meta.title,
    difficulty: meta.difficulty,
    concepts: meta.concepts,
    tagline: meta.tagline,
    briefing,
    evidence,
    objectives,
    sources,
    hints: meta.hints,
  }
  return { compiled: { folder, bundle, assets }, issues }
}

type Report = (message: string) => void

/** Ids, references between objectives and sources, warrants. */
function checkStructure(meta: CaseYaml, error: Report, warn: Report) {
  const duplicates = (values: string[]) => [
    ...new Set(values.filter((v, i) => values.indexOf(v) !== i)),
  ]

  for (const id of duplicates(meta.objectives.map((o) => o.id)))
    error(`objective id "${id}" is used twice`)
  for (const id of duplicates(meta.sources.map((s) => s.id)))
    error(`source id "${id}" is used twice`)
  const allTables = meta.sources.flatMap((s) => s.tables)
  for (const name of duplicates(allTables)) {
    error(`table "${name}" is listed twice: table names must be unique across all sources`)
  }

  if (!meta.objectives.some((o) => o.id === 'main')) error('needs an objective with id "main"')

  const sources = new Map(meta.sources.map((s) => [s.id, s]))
  const unlocked = new Set<string>()
  for (const objective of meta.objectives) {
    for (const id of objective.unlocks) {
      const source = sources.get(id)
      if (!source) error(`objective "${objective.id}" unlocks unknown source "${id}"`)
      else if (!source.requires_warrant) {
        error(`objective "${objective.id}" unlocks "${id}", which has no requires_warrant: true`)
      }
      unlocked.add(id)
    }
  }
  for (const source of meta.sources) {
    if (source.requires_warrant && !unlocked.has(source.id)) {
      error(`source "${source.id}" requires a warrant but no objective unlocks it`)
    }
  }
  if (!meta.sources.some((s) => !s.requires_warrant))
    error('at least one source must be open from the start')

  // Regular organisations keep their name and tables (docs/WORLD.md); one-offs can't take a regular
  // table's name, since every regular table is in every case.
  for (const source of meta.sources) {
    const regular = REGULAR_ORGANISATIONS.find((o) => o.id === source.id)
    if (regular) {
      if (source.name !== regular.name) {
        error(`source "${source.id}" is a regular organisation: its name is "${regular.name}"`)
      }
      for (const name of source.tables) {
        if (!regular.tables.some((t) => t.name === name)) {
          error(`table "${name}" is not one of ${regular.name}'s tables (see docs/WORLD.md)`)
        }
      }
    } else {
      for (const name of source.tables) {
        if (REGULAR_TABLE_NAMES.has(name)) {
          error(
            `table "${name}" belongs to a regular organisation: give "${source.id}"'s table another name`,
          )
        }
      }
    }
  }
  if (meta.hints.length === 0) warn('no hints')
}

async function readEvidence(dir: string, caseId: string, error: Report, warn: Report) {
  const evidence: EvidenceItem[] = []
  const assets: Asset[] = []
  const evidenceDir = path.join(dir, 'evidence')
  const files = existsSync(evidenceDir) ? (await readdir(evidenceDir)).sort() : []
  if (files.length === 0) warn('no evidence files')

  const ids = new Set<string>()
  for (const file of files) {
    const match = EVIDENCE_FILE.exec(file)
    if (!match) {
      error(
        `evidence/${file}: name it NN-name.md or NN-name.(png|jpg|webp|avif|svg), e.g. 01-receipt.png`,
      )
      continue
    }
    const [, , id, ext] = match as unknown as [string, string, string, string]
    if (ids.has(id)) error(`evidence/${file}: another evidence file is also called "${id}"`)
    ids.add(id)

    if (ext === 'md') {
      const { data, body } = splitFrontMatter(await readText(path.join(evidenceDir, file)))
      const title = (data as { title?: unknown } | undefined)?.title
      if (title !== undefined && typeof title !== 'string')
        error(`evidence/${file}: title must be text`)
      if (!body.trim()) error(`evidence/${file} is empty`)
      evidence.push({
        id,
        title: typeof title === 'string' ? title : titleFromSlug(id),
        kind: 'text',
        body: body.trim(),
      })
    } else {
      const to = `${caseId}/evidence/${file}`
      assets.push({ from: path.join(evidenceDir, file), to })
      evidence.push({ id, title: titleFromSlug(id), kind: 'image', src: `cases/${to}` })
    }
  }
  return { evidence, assets }
}

interface TableFile {
  file: string
  source: string
  sql: string
}

/** Data files by table name. Every listed table needs one, and every file must be listed. */
async function readTables(dir: string, meta: CaseYaml, error: Report) {
  const tables = new Map<string, TableFile>()
  const dataDir = path.join(dir, 'data')
  const files = existsSync(dataDir) ? (await readdir(dataDir)).sort() : []
  const listed = new Map(meta.sources.flatMap((s) => s.tables.map((t) => [`${s.id}__${t}`, s.id])))

  for (const file of files) {
    const match = DATA_FILE.exec(file)
    if (!match) {
      error(`data/${file}: name it <source id>__<table>.sql`)
      continue
    }
    const [, source, table] = match as unknown as [string, string, string]
    if (!listed.has(`${source}__${table}`)) {
      error(`data/${file}: table "${table}" is not listed under source "${source}" in case.yaml`)
      continue
    }
    tables.set(table, { file, source, sql: (await readText(path.join(dataDir, file))).trim() })
  }
  for (const [key, source] of listed) {
    const table = key.slice(source.length + 2)
    if (!tables.has(table)) error(`missing data file data/${key}.sql`)
  }
  return tables
}

/** Normalised plain answers by objective id, from solution.md's front matter. */
async function readAnswers(dir: string, meta: CaseYaml, error: Report) {
  const answers = new Map<string, string[]>()
  const file = path.join(dir, 'solution.md')
  if (!existsSync(file)) {
    error('missing solution.md')
    return answers
  }
  let data: unknown
  try {
    data = splitFrontMatter(await readText(file)).data
  } catch (e) {
    error(`solution.md front matter is not valid YAML: ${(e as Error).message}`)
    return answers
  }
  const parsed = solutionFrontMatterSchema.safeParse(data ?? {})
  if (!parsed.success) {
    for (const message of zodMessages(parsed.error)) error(`solution.md front matter: ${message}`)
    return answers
  }

  const objectives = new Map(meta.objectives.map((o) => [o.id, o]))
  for (const [id, value] of Object.entries(parsed.data.answers)) {
    const objective = objectives.get(id)
    if (!objective) {
      error(`solution.md: answer for unknown objective "${id}"`)
      continue
    }
    const normalised: string[] = []
    for (const plain of Array.isArray(value) ? value : [value]) {
      const n = normaliseAnswer(plain, objective.accept)
      if (n === null)
        error(`solution.md: answer "${plain}" for "${id}" is not a valid ${objective.accept}`)
      else normalised.push(n)
    }
    answers.set(id, normalised)
  }
  for (const id of objectives.keys()) {
    if (!answers.has(id)) error(`solution.md: no answer for objective "${id}"`)
  }
  return answers
}

/** solution.sql split at `-- objective: <id>` lines. */
export function splitSolutionSql(text: string): {
  queries: Map<string, string>
  problems: string[]
} {
  const queries = new Map<string, string>()
  const problems: string[] = []
  let current: string | undefined
  let lines: string[] = []
  const flush = () => {
    if (current === undefined) {
      const stray = lines.filter((line) => line.trim() && !line.trim().startsWith('--'))
      if (stray.length) problems.push('SQL before the first "-- objective: <id>" line')
    } else if (queries.has(current)) {
      problems.push(`objective "${current}" has two queries`)
    } else {
      queries.set(current, lines.join('\n').trim())
    }
    lines = []
  }
  for (const line of text.split('\n')) {
    const marker = /^--\s*objective:\s*(\S+)\s*$/.exec(line.trim())
    if (marker) {
      flush()
      current = marker[1]
    } else lines.push(line)
  }
  flush()
  return { queries, problems }
}

async function readSolutionQueries(dir: string, meta: CaseYaml, error: Report) {
  const file = path.join(dir, 'solution.sql')
  if (!existsSync(file)) {
    error('missing solution.sql')
    return new Map<string, string>()
  }
  const { queries, problems } = splitSolutionSql(await readText(file))
  for (const problem of problems) error(`solution.sql: ${problem}`)
  const ids = new Set(meta.objectives.map((o) => o.id))
  for (const [id, sql] of queries) {
    if (!ids.has(id)) error(`solution.sql: query for unknown objective "${id}"`)
    else if (!sql) error(`solution.sql: the query for "${id}" is empty`)
  }
  for (const id of ids) if (!queries.has(id)) error(`solution.sql: no query for objective "${id}"`)
  return queries
}

function userTables(db: Database): string[] {
  const result = db.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  )
  return (result[0]?.values ?? []).map((row) => String(row[0]))
}

/** Each data file must load into an empty database and create exactly its own table. */
function checkTables(
  SQL: SqlJsStatic,
  meta: CaseYaml,
  tables: Map<string, TableFile>,
  error: Report,
  warn: Report,
) {
  for (const source of meta.sources) {
    for (const name of source.tables) {
      const { file, sql } = tables.get(name)!
      const db = new SQL.Database()
      try {
        db.exec(sql)
        const created = userTables(db)
        if (created.length !== 1 || created[0] !== name) {
          error(
            `data/${file} must create exactly one table, "${name}" (it created: ${created.join(', ') || 'none'})`,
          )
          continue
        }
        const rows = Number(db.exec(`SELECT COUNT(*) FROM "${name}"`)[0]?.values[0]?.[0] ?? 0)
        if (rows < MIN_ROWS || rows > MAX_ROWS) {
          warn(`table "${name}" has ${rows} rows (aim for ${MIN_ROWS} to ${MAX_ROWS})`)
        }
      } catch (e) {
        error(`data/${file} fails to load: ${(e as Error).message}`)
      } finally {
        db.close()
      }
    }
  }
}

let fillerFiles: Promise<Map<string, string>> | undefined
/** Read world/filler/ again on the next compile (the dev server calls it when the files change). */
export function forgetFiller(): void {
  fillerFiles = undefined
}
/** world/filler/*.sql by table name. */
function readFiller(): Promise<Map<string, string>> {
  fillerFiles ??= (async () => {
    const files = new Map<string, string>()
    if (!existsSync(FILLER_DIR)) return files
    for (const file of await readdir(FILLER_DIR)) {
      const match = DATA_FILE.exec(file)
      if (match) files.set(match[2], await readText(path.join(FILLER_DIR, file)))
    }
    return files
  })()
  return fillerFiles
}

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') return String(value)
  return `'${String(value).replace(/'/g, "''")}'`
}

/**
 * Every organisation the player can ask, in directory order: all regular organisations (the case's own
 * name, blurb and warrant where it lists one) and the case's one-off businesses. A regular table the case
 * doesn't supply gets stand-in data, minus any row that shares a key (a name, plate, phone...) with the
 * case's own data, so stand-in records never join onto the real trail.
 */
async function buildSources(
  SQL: SqlJsStatic,
  meta: CaseYaml,
  tables: Map<string, TableFile>,
  error: Report,
): Promise<CaseSource[]> {
  const filler = await readFiller()

  // Every text value in the case's own data.
  const caseValues = new Set<string>()
  const all = new SQL.Database()
  try {
    for (const { sql } of tables.values()) all.exec(sql)
    for (const name of userTables(all)) {
      for (const row of all.exec(`SELECT * FROM "${name}"`)[0]?.values ?? []) {
        for (const value of row) if (typeof value === 'string') caseValues.add(value)
      }
    }
  } finally {
    all.close()
  }

  const standIn = (name: string, keys: string[]): CaseTable | undefined => {
    const text = filler.get(name)
    if (!text) {
      error(`no stand-in data for regular table "${name}": run pnpm world:filler`)
      return undefined
    }
    const db = new SQL.Database()
    try {
      db.exec(text)
      const create = String(
        db.exec(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = '${name}'`)[0]
          .values[0][0],
      )
      for (const key of keys) {
        db.run(`DELETE FROM "${name}" WHERE "${key}" IN (SELECT value FROM json_each(?))`, [
          JSON.stringify([...caseValues]),
        ])
      }
      const result = db.exec(`SELECT * FROM "${name}"`)[0]
      const columns = result?.columns ?? []
      const rows = (result?.values ?? []).map((row) => `  (${row.map(sqlLiteral).join(', ')})`)
      const insert = rows.length
        ? `\n\nINSERT INTO ${name} (${columns.join(', ')}) VALUES\n${rows.join(',\n')};`
        : ''
      return { name, sql: `${create};${insert}` }
    } finally {
      db.close()
    }
  }

  const sources: CaseSource[] = []
  for (const org of REGULAR_ORGANISATIONS) {
    const own = meta.sources.find((s) => s.id === org.id)
    const ownTables = (own?.tables ?? []).map((name) => ({ name, sql: tables.get(name)!.sql }))
    const fill = org.tables
      .filter((t) => !own?.tables.includes(t.name))
      .map((t) => standIn(t.name, t.keys))
      .filter((t): t is CaseTable => t !== undefined)
    sources.push({
      id: org.id,
      name: org.name,
      blurb: own?.blurb ?? org.blurb,
      requiresWarrant: own?.requires_warrant ?? false,
      tables: [...ownTables, ...fill],
    })
  }
  for (const source of meta.sources) {
    if (REGULAR_ORGANISATIONS.some((o) => o.id === source.id)) continue
    sources.push({
      id: source.id,
      name: source.name,
      blurb: source.blurb,
      requiresWarrant: source.requires_warrant,
      tables: source.tables.map((name) => ({ name, sql: tables.get(name)!.sql })),
    })
  }
  return sources.sort(directoryOrder)
}

/** Columns and rows of the last statement that returns columns. */
function lastResult(db: Database, sql: string) {
  let last: { columns: string[]; rows: unknown[][] } | undefined
  for (const stmt of db.iterateStatements(sql)) {
    try {
      const columns = stmt.getColumnNames()
      const rows: unknown[][] = []
      while (stmt.step()) rows.push(stmt.get())
      if (columns.length) last = { columns, rows }
    } finally {
      stmt.free()
    }
  }
  return last
}

/**
 * Solve the case the way a player can: start with the open sources, run each objective's query, and add
 * the sources a solved checkpoint unlocks, until nothing changes. Every objective must be reached, return
 * exactly one row and one column, and match its answer in solution.md.
 */
function checkSolutions(
  SQL: SqlJsStatic,
  meta: CaseYaml,
  tables: Map<string, TableFile>,
  queries: Map<string, string>,
  answers: Map<string, string[]>,
  error: Report,
) {
  const available = new Set(meta.sources.filter((s) => !s.requires_warrant).map((s) => s.id))
  const pending = new Map(meta.objectives.map((o) => [o.id, o]))
  const blocked = new Map<string, string>()

  let progress = true
  while (progress && pending.size) {
    progress = false
    for (const objective of [...pending.values()]) {
      const db = new SQL.Database()
      try {
        for (const source of meta.sources) {
          if (!available.has(source.id)) continue
          for (const name of source.tables) db.exec(tables.get(name)!.sql)
        }
        let result: ReturnType<typeof lastResult>
        try {
          result = lastResult(db, queries.get(objective.id)!)
        } catch (e) {
          const message = (e as Error).message
          const missing = /no such table: (?:\w+\.)?"?(\w+)"?/.exec(message)?.[1]
          const lockedSource = missing ? tables.get(missing)?.source : undefined
          if (lockedSource && !available.has(lockedSource)) {
            blocked.set(objective.id, `needs table "${missing}" from source "${lockedSource}"`)
            continue // try again once more sources are unlocked
          }
          pending.delete(objective.id)
          progress = true
          error(`solution.sql "${objective.id}" fails: ${message}`)
          continue
        }

        pending.delete(objective.id)
        progress = true
        for (const id of objective.unlocks) available.add(id)
        checkResult(objective, result, answers.get(objective.id) ?? [], error)
      } finally {
        db.close()
      }
    }
  }

  for (const id of pending.keys()) {
    error(
      `objective "${id}" can't be solved: it ${blocked.get(id)}, which is never unlocked before it`,
    )
  }
}

function checkResult(
  objective: CaseYaml['objectives'][number],
  result: ReturnType<typeof lastResult>,
  answers: string[],
  error: Report,
) {
  const where = `solution.sql "${objective.id}"`
  if (!result) return error(`${where} returns no result set (does it end with a SELECT?)`)
  if (result.rows.length !== 1) {
    return error(
      `${where} must return exactly one row, got ${result.rows.length}: the answer isn't unique`,
    )
  }
  if (result.columns.length !== 1) {
    return error(`${where} must return one column (the answer), got ${result.columns.length}`)
  }
  const value = result.rows[0]![0]
  if (typeof value !== 'string' && typeof value !== 'number') {
    return error(`${where} returns ${value === null ? 'NULL' : 'a blob'}, not an answer`)
  }
  const normalised = normaliseAnswer(String(value), objective.accept)
  if (normalised === null)
    return error(`${where} returns "${value}", which is not a valid ${objective.accept}`)
  if (!answers.includes(normalised)) {
    error(
      `${where} returns "${value}" but solution.md's answer is different (normalised: "${normalised}")`,
    )
  }
}

/** Replace `outDir` with the compiled bundles, schedule.json and evidence images. */
export async function writeCases(result: CompileResult, outDir: string): Promise<void> {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })
  for (const { bundle, assets } of result.cases) {
    await writeFile(path.join(outDir, `${bundle.id}.json`), JSON.stringify(bundle))
    for (const asset of assets) {
      const to = path.join(outDir, asset.to)
      await mkdir(path.dirname(to), { recursive: true })
      await cp(asset.from, to)
    }
  }
  await writeFile(path.join(outDir, 'schedule.json'), JSON.stringify(result.schedule, null, 2))
}

/** One line per issue, errors first. */
export function formatIssues(issues: Issue[]): string {
  return [...issues]
    .sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1))
    .map((i) => `${i.level === 'error' ? 'error' : 'warn '}  ${i.case}: ${i.message}`)
    .join('\n')
}
