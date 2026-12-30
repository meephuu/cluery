// Shapes of the compiled case files in public/cases/. Written by scripts/cases, read by the game.
// See docs/CASE_FORMAT.md. Bump CASE_FORMAT_VERSION when a shipped shape changes.

import type { AnswerKind } from '../lib/answers.ts'

export const CASE_FORMAT_VERSION = 4

/** SQL concepts a case can list in `concepts:`. Add new ones here. */
export const SQL_CONCEPTS = [
  'select',
  'where',
  'order-by',
  'limit',
  'distinct',
  'like',
  'in',
  'between',
  'null',
  'aggregate',
  'group-by',
  'having',
  'join',
  'left-join',
  'self-join',
  'subquery',
  'cte',
  'window',
  'case',
  'date-functions',
  'string-functions',
  'union',
] as const

export type SqlConcept = (typeof SQL_CONCEPTS)[number]

/** The printed tag on an evidence bag. The case and item numbers come from the case and the list. */
export interface EvidenceTag {
  /** Where the item was found, e.g. "Lantern Alley, by the bins". */
  found: string
  /** When, as written on the tag, e.g. "00:45, 4 January 2027". */
  foundAt: string
  /** The officer who bagged it. */
  baggedBy: string
}

export interface EvidenceItem {
  /** From the file name without its order prefix: `01-witness-statement.md` is `witness-statement`. */
  id: string
  /** A photo's handwritten caption, or the item named on a bag's tag. */
  title: string
  /** A photo (`image`) or a physical item in a sealed bag (`bag`). */
  kind: 'image' | 'bag'
  /** Markdown: what is written on the back of a photo, or a bag's officer's note. */
  body?: string
  /**
   * Path under the site root of a photo or a bagged item's picture, e.g.
   * `cases/<id>/evidence/02-receipt.png`. A bag without one shows a placeholder.
   */
  src?: string
  /** A bag's tag. */
  tag?: EvidenceTag
}

export interface CaseTable {
  name: string
  /** CREATE TABLE + INSERTs, run in the SQL worker when the player requests the table. */
  sql: string
}

export interface CaseSource {
  id: string
  name: string
  blurb: string
  /** Locked until an objective that lists this source in `unlocks` is solved. */
  requiresWarrant: boolean
  /** The bureau's own files: in the database from the start, never requested. */
  onFile: boolean
  tables: CaseTable[]
}

export interface CaseObjective {
  id: string
  prompt: string
  /** How to normalise the player's answer before hashing it. */
  accept: AnswerKind
  /** `sha256:<hex>` of each accepted answer, see `hashAnswer`. */
  answerHashes: string[]
  /** Sources this objective's answer unlocks (a checkpoint). Empty for the main question. */
  unlocks: string[]
}

/** public/cases/<id>.json */
export interface CaseBundle {
  formatVersion: typeof CASE_FORMAT_VERSION
  id: string
  number: number
  /** `YYYY-MM-DD` the case runs, or null for a draft. */
  date: string | null
  title: string
  difficulty: number
  concepts: SqlConcept[]
  tagline: string
  /** Markdown. */
  briefing: string
  evidence: EvidenceItem[]
  objectives: CaseObjective[]
  sources: CaseSource[]
  /** Outside tables the case can't be solved without, from the reference queries: they fill the coffee mug. */
  keyTables: string[]
  /** Shown in order, one to a page of the hint pad. */
  hints: string[]
}

/** A note on one part of a reference query: `at` is that part, as it stands in the query, on one line. */
export interface SolutionNote {
  at: string
  note: string
}

/** How one of the case's questions is answered. */
export interface SolutionStep {
  /** The objective's id. */
  objective: string
  /** The answer, as a person writes it. */
  answer: string
  /** What the case file says that leads there. */
  clues: string[]
  /** The reference query. */
  query: string
  /** In the order they come in the query. */
  notes: SolutionNote[]
  /** The near-misses in the records, and what rules each one out. */
  ruledOut: string[]
}

/**
 * public/cases/<id>/solution.txt, encoded (src/lib/solution.ts). Loaded only when the player opens it: once the
 * case is solved, or given up on.
 */
export interface CaseSolution {
  id: string
  /** One per objective, in the order of the case's objectives. */
  steps: SolutionStep[]
  /** Markdown: the whole story, told. */
  writeUp: string
}

export interface ScheduleEntry {
  id: string
  number: number
  /** `YYYY-MM-DD`, or null for a draft (dev server only). */
  date: string | null
  title: string
  difficulty: number
  tagline: string
}

/** public/cases/schedule.json: scheduled cases by date, then drafts (dev server only). */
export interface Schedule {
  formatVersion: typeof CASE_FORMAT_VERSION
  cases: ScheduleEntry[]
}
