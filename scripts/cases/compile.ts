// Compile and validate handwritten cases: cases/<folder>/ -> CaseBundle + schedule.
// Every check in docs/CASE_FORMAT.md "What the validator checks" lives here, so a case that builds is a
// case that validates. Plain answers are read from solution.md and hashed: a bundle never holds them. They go
// into the case's solution file only, which the game opens once the case is over.
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { parse as parseYaml } from 'yaml'
import {
  CASE_FORMAT_VERSION,
  type CaseBundle,
  type CaseObjective,
  type CaseSolution,
  type CaseSource,
  type CaseTable,
  type EvidenceItem,
  type Schedule,
  type SolutionStep,
} from '../../src/case/types.ts'
import { hashAnswer, normaliseAnswer } from '../../src/lib/answers.ts'
import { encodeSolution } from '../../src/lib/solution.ts'
import {
  BUREAU,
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
  solution: CaseSolution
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

/** Data shared by every case: stand-in tables and the bureau's own files. */
export const WORLD_DIR = path.resolve(import.meta.dirname, '../../world')
/** Stand-in data for regular tables a case doesn't supply (scripts/world/filler.ts writes it). */
export const FILLER_DIR = path.join(WORLD_DIR, 'filler')
/** The bureau's tables: bureau-wide rows, and the schemas of the tables a case or the game fills. */
export const BUREAU_DIR = path.join(WORLD_DIR, 'bureau')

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
    const gap = (Date.parse(dates[i]!) - Date.parse(dates[i - 1]!)) / (7 * 86_400_000) - 1
    if (gap > 0) {
      issues.push({
        case: 'cases',
        level: 'warning',
        message: `schedule gap: no new case for ${gap} week(s) between ${dates[i - 1]} and ${dates[i]}`,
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
  else if (meta.date && new Date(meta.date).getUTCDay() !== 1)
    error(`date ${meta.date} is not a Monday: a case comes out on a Monday and runs all week`)

  checkStructure(meta, error, warn)

  // briefing.md
  const briefingFile = path.join(dir, 'briefing.md')
  const briefing = existsSync(briefingFile) ? (await readText(briefingFile)).trim() : ''
  if (!briefing) error('briefing.md is missing or empty')

  const { evidence, assets } = await readEvidence(dir, meta.id, error, warn)
  const { tables, bureauFiles } = await readTables(dir, meta, error)
  const queries = await readSolutionQueries(dir, meta, error)
  const { answers, solution } = await readSolution(dir, meta, queries, error)

  if (issues.some((i) => i.level === 'error')) return done()

  // SQL: every table loads on its own, then every objective is solvable with an answer that matches.
  const SQL = await loadSqlJs()
  checkTables(SQL, meta, tables, error, warn)
  const bureau = await buildBureau(SQL, bureauFiles, error, warn)
  if (issues.some((i) => i.level === 'error')) return done()
  checkSolutions(SQL, meta, tables, bureau, queries, answers, error)
  if (issues.some((i) => i.level === 'error')) return done()
  const sources = await buildSources(SQL, meta, tables, bureau, error)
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
    keyTables: keyTables(meta, queries),
    hints: meta.hints,
  }
  return { compiled: { folder, bundle, solution, assets }, issues }
}

type Report = (message: string) => void

/** The tables from outside the bureau that the reference queries read. */
function keyTables(meta: CaseYaml, queries: Map<string, string>): string[] {
  const sql = [...queries.values()].join('\n').replace(/--.*$/gm, '')
  const read = new Set(
    [...sql.matchAll(/\b(?:from|join)\s+"?(\w+)/gi)].map(([, name]) => name!.toLowerCase()),
  )
  return meta.sources.flatMap((s) => s.tables).filter((name) => read.has(name.toLowerCase()))
}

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
  // or bureau table's name, since those tables are in every case.
  for (const source of meta.sources) {
    if (source.id === BUREAU.id) {
      error(
        `"${BUREAU.id}" is the bureau: its tables are on file from the start, so it isn't listed under sources (add data/bbi__<table>.sql files instead)`,
      )
      continue
    }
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
        if (BUREAU.tables.some((t) => t.name === name)) {
          error(`table "${name}" belongs to the bureau: give "${source.id}"'s table another name`)
        } else if (REGULAR_TABLE_NAMES.has(name)) {
          error(
            `table "${name}" belongs to a regular organisation: give "${source.id}"'s table another name`,
          )
        }
      }
    }
  }
  if (meta.hints.length === 0) warn('no hints')
}

/**
 * Evidence files, in name order. An image is a photo; a markdown file of the same name gives its caption
 * and the back. `NN-bag-<name>.md` is an item in an evidence bag: its tag in the front matter, the
 * officer's note as the body, and the item's picture in an image of the same name. There are no papers:
 * a markdown file with neither is an error (put what it says in the briefing).
 */
async function readEvidence(dir: string, caseId: string, error: Report, warn: Report) {
  const evidence: EvidenceItem[] = []
  const assets: Asset[] = []
  const evidenceDir = path.join(dir, 'evidence')
  const files = existsSync(evidenceDir) ? (await readdir(evidenceDir)).sort() : []
  if (files.length === 0) warn('no evidence files')

  /** Files by name without the extension, e.g. `02-bag-matchbook`. */
  const groups = new Map<string, { id: string; md?: string; image?: string }>()
  const stemOf = new Map<string, string>()
  for (const file of files) {
    const match = EVIDENCE_FILE.exec(file)
    if (!match) {
      error(
        `evidence/${file}: name it NN-name.md or NN-name.(png|jpg|webp|avif|svg), e.g. 01-receipt.png`,
      )
      continue
    }
    const [, order, id, ext] = match as unknown as [string, string, string, string]
    const stem = `${order}-${id}`
    if (stemOf.has(id) && stemOf.get(id) !== stem) {
      error(`evidence/${file}: another evidence file is also called "${id}"`)
      continue
    }
    stemOf.set(id, stem)
    const group = groups.get(stem) ?? { id }
    groups.set(stem, group)
    if (ext === 'md') group.md = file
    else if (group.image)
      error(`evidence/${file}: ${group.image} is already the picture for "${id}"`)
    else group.image = file
  }

  for (const [stem, { id, md, image }] of groups) {
    const bag = id.startsWith('bag-')
    let data: Record<string, unknown> = {}
    let body = ''
    if (md) {
      const split = splitFrontMatter(await readText(path.join(evidenceDir, md)))
      data = (split.data ?? {}) as Record<string, unknown>
      body = split.body.trim()
      if (data.title !== undefined && typeof data.title !== 'string')
        error(`evidence/${md}: title must be text`)
    }
    const title =
      typeof data.title === 'string' ? data.title : titleFromSlug(bag ? id.slice(4) : id)
    let src: string | undefined
    if (image) {
      const to = `${caseId}/evidence/${image}`
      assets.push({ from: path.join(evidenceDir, image), to })
      src = `cases/${to}`
    }

    if (bag) {
      if (!md) {
        error(`evidence/${image}: an evidence bag needs its tag: add ${stem}.md`)
        continue
      }
      const missing = (['found', 'found_at', 'bagged_by'] as const).filter(
        (key) => typeof data[key] !== 'string' || !(data[key] as string).trim(),
      )
      if (missing.length) error(`evidence/${md}: the tag needs ${missing.join(', ')} (text)`)
      if (!body) error(`evidence/${md}: write the officer's note below the front matter`)
      if (!image)
        warn(`evidence/${md}: no picture of the item (${stem}.png); a placeholder is shown`)
      evidence.push({
        id,
        title,
        kind: 'bag',
        body,
        ...(src ? { src } : {}),
        tag: {
          found: String(data.found ?? ''),
          foundAt: String(data.found_at ?? ''),
          baggedBy: String(data.bagged_by ?? ''),
        },
      })
    } else if (src) {
      evidence.push({ id, title, kind: 'image', src, ...(body ? { body } : {}) })
    } else {
      error(
        `evidence/${md}: a markdown file needs a photo of the same name (${stem}.png) or a bag (NN-bag-name.md); papers are gone, put what it says in the briefing`,
      )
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
  /** data/bbi__<table>.sql: the case's part of the bureau's files, not listed in case.yaml. */
  const bureauFiles = new Map<string, TableFile>()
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
    if (source === BUREAU.id) {
      const kind = BUREAU.tables.find((t) => t.name === table)?.kind
      if (!kind) error(`data/${file}: the bureau has no table "${table}" (see docs/WORLD.md)`)
      else if (kind === 'game') {
        error(`data/${file}: ${table} starts empty in every case; the game fills it as you play`)
      } else {
        const sql = (await readText(path.join(dataDir, file))).trim()
        bureauFiles.set(table, { file, source, sql })
      }
      continue
    }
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
  return { tables, bureauFiles }
}

/**
 * solution.md: the normalised plain answers by objective id, and the solution as the player reads it, its notes
 * matched to the reference queries.
 */
async function readSolution(
  dir: string,
  meta: CaseYaml,
  queries: Map<string, string>,
  error: Report,
) {
  const answers = new Map<string, string[]>()
  const solution: CaseSolution = { id: meta.id, steps: [], writeUp: '' }
  const read = { answers, solution }
  const file = path.join(dir, 'solution.md')
  if (!existsSync(file)) {
    error('missing solution.md')
    return read
  }
  let data: unknown
  try {
    const { data: front, body } = splitFrontMatter(await readText(file))
    data = front
    solution.writeUp = body.trim()
  } catch (e) {
    error(`solution.md front matter is not valid YAML: ${(e as Error).message}`)
    return read
  }
  if (!solution.writeUp) error('solution.md has no write-up')
  const parsed = solutionFrontMatterSchema.safeParse(data ?? {})
  if (!parsed.success) {
    for (const message of zodMessages(parsed.error)) error(`solution.md front matter: ${message}`)
    return read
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

  const { walkthrough } = parsed.data
  for (const id of Object.keys(walkthrough)) {
    if (!objectives.has(id)) error(`solution.md: walkthrough for unknown objective "${id}"`)
  }
  for (const id of objectives.keys()) {
    const written = walkthrough[id]
    if (!written) {
      error(`solution.md: no walkthrough for objective "${id}"`)
      continue
    }
    const plain = parsed.data.answers[id]
    const query = withoutOpeningComments(queries.get(id) ?? '')
    if (plain === undefined || !query) continue // said already
    solution.steps.push({
      objective: id,
      answer: Array.isArray(plain) ? plain[0]! : plain,
      clues: written.clues,
      query,
      notes: placeNotes(id, query, written.notes, error),
      ruledOut: written.ruled_out,
    })
  }
  return read
}

/** A reference query without the comment lines over it: those are for whoever writes the case. */
const withoutOpeningComments = (sql: string) => sql.replace(/^(?:\s*--.*\n)+/, '').trim()

/** Checks that each note points at one part of the query, and puts them in the order of the query. */
function placeNotes(
  id: string,
  query: string,
  notes: SolutionStep['notes'],
  error: Report,
): SolutionStep['notes'] {
  const placed: { from: number; to: number; note: SolutionStep['notes'][number] }[] = []
  for (const note of notes) {
    const from = query.indexOf(note.at)
    const where = `solution.md: walkthrough "${id}": "${note.at}"`
    if (note.at.includes('\n')) error(`${where} must be on one line`)
    else if (from < 0) error(`${where} isn't in the query in solution.sql`)
    else if (query.includes(note.at, from + 1)) error(`${where} is in the query more than once`)
    else placed.push({ from, to: from + note.at.length, note })
  }
  placed.sort((a, b) => a.from - b.from)
  placed.forEach((p, i) => {
    const next = placed[i + 1]
    if (next && next.from < p.to)
      error(`solution.md: walkthrough "${id}": "${p.note.at}" and "${next.note.at}" overlap`)
  })
  return placed.map((p) => p.note)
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

const worldFiles = new Map<string, Promise<Map<string, string>>>()
/** Read world/ again on the next compile (the dev server calls it when the files change). */
export function forgetWorld(): void {
  worldFiles.clear()
}
/** The `<source>__<table>.sql` files of a world/ folder, by table name. */
function readWorld(dir: string): Promise<Map<string, string>> {
  let files = worldFiles.get(dir)
  if (!files) {
    files = (async () => {
      const found = new Map<string, string>()
      if (!existsSync(dir)) return found
      for (const file of await readdir(dir)) {
        const match = DATA_FILE.exec(file)
        if (match) found.set(match[2], (await readText(path.join(dir, file))).trim())
      }
      return found
    })()
    worldFiles.set(dir, files)
  }
  return files
}

/**
 * The bureau's tables, on file from the start (BUREAU in src/world/organisations.ts): a case's own
 * persons_of_interest and evidence_log (empty if it has none), the bureau-wide known_offenders and agents
 * plus any rows the case adds, and warrants, empty until the game grants one.
 */
async function buildBureau(
  SQL: SqlJsStatic,
  files: Map<string, TableFile>,
  error: Report,
  warn: Report,
): Promise<CaseTable[]> {
  const world = await readWorld(BUREAU_DIR)
  const out: CaseTable[] = []
  for (const { name, kind } of BUREAU.tables) {
    const worldFile = `world/bureau/${BUREAU.id}__${name}.sql`
    const base = world.get(name)
    if (!base) {
      error(`missing ${worldFile}`)
      continue
    }
    const own = files.get(name)
    let sql = base
    let from = worldFile
    if (kind === 'case') {
      if (own) [sql, from] = [own.sql, `data/${own.file}`]
      else warn(`no data/${BUREAU.id}__${name}.sql: the bureau's ${name} table will be empty`)
    } else if (kind === 'world' && own) {
      if (/\bCREATE\s+TABLE\b/i.test(own.sql)) {
        error(`data/${own.file} adds rows to the bureau's ${name}: INSERTs only, no CREATE TABLE`)
        continue
      }
      ;[sql, from] = [`${base}\n\n${own.sql}`, `data/${own.file}`]
    }
    const db = new SQL.Database()
    try {
      db.exec(sql)
      const created = userTables(db)
      if (created.length !== 1 || created[0] !== name) {
        error(
          `${from} must create exactly one table, "${name}" (it created: ${created.join(', ') || 'none'})`,
        )
      } else out.push({ name, sql })
    } catch (e) {
      error(`${from} fails to load: ${(e as Error).message}`)
    } finally {
      db.close()
    }
  }
  return out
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
  bureau: CaseTable[],
  error: Report,
): Promise<CaseSource[]> {
  const filler = await readWorld(FILLER_DIR)

  // Every text value in the case's own data, the bureau's files included.
  const caseValues = new Set<string>()
  const all = new SQL.Database()
  try {
    for (const { sql } of [...tables.values(), ...bureau]) all.exec(sql)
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

  const sources: CaseSource[] = [
    {
      id: BUREAU.id,
      name: BUREAU.name,
      blurb: BUREAU.blurb,
      requiresWarrant: false,
      onFile: true,
      tables: bureau,
    },
  ]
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
      onFile: false,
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
      onFile: false,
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
  bureau: CaseTable[],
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
        // The bureau's files are on the terminal from the start.
        for (const { sql } of bureau) db.exec(sql)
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

/** Replace `outDir` with the compiled bundles, their solutions, schedule.json and evidence images. */
export async function writeCases(result: CompileResult, outDir: string): Promise<void> {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })
  for (const { bundle, solution, assets } of result.cases) {
    await writeFile(path.join(outDir, `${bundle.id}.json`), JSON.stringify(bundle))
    await mkdir(path.join(outDir, bundle.id), { recursive: true })
    await writeFile(path.join(outDir, bundle.id, 'solution.txt'), encodeSolution(solution))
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
