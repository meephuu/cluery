// Schemas for the files a case writer edits: case.yaml and solution.md's front matter.
// The contract is docs/CASE_FORMAT.md: change both together.
import { z } from 'zod'
import { SQL_CONCEPTS } from '../../src/case/types.ts'
import { ANSWER_KINDS } from '../../src/lib/answers.ts'

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use lower-case letters and digits joined by dashes')

const tableName = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, 'use a lower-case SQL name (letters, digits, _)')
  .refine((name) => !name.includes('__'), 'no double underscore (it separates source and table)')

const text = z.string().trim().min(1)

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD')

export const caseYamlSchema = z.strictObject({
  id: slug,
  number: z.int().positive(),
  date: isoDate.optional(),
  title: text,
  difficulty: z.int().min(1).max(5),
  concepts: z.array(z.enum(SQL_CONCEPTS)).min(1),
  tagline: text,
  objectives: z
    .array(
      z.strictObject({
        id: slug,
        prompt: text,
        accept: z.enum(ANSWER_KINDS),
        unlocks: z.array(slug).default([]),
      }),
    )
    .min(1),
  sources: z
    .array(
      z.strictObject({
        id: slug,
        name: text,
        blurb: text,
        tables: z.array(tableName).min(1),
        requires_warrant: z.boolean().default(false),
      }),
    )
    .min(1),
  hints: z.array(text).default([]),
})

export type CaseYaml = z.infer<typeof caseYamlSchema>

const answer = z.union([z.string(), z.number()]).transform(String)

export const solutionFrontMatterSchema = z.strictObject({
  /** Plain answers by objective id. A list gives alternatives that are all accepted. */
  answers: z.record(z.string(), z.union([answer, z.array(answer).min(1)])),
  /** How each question is answered, by objective id: what the player reads once the case is over. */
  walkthrough: z.record(
    z.string(),
    z.strictObject({
      clues: z.array(text).min(1),
      /** Notes on parts of the objective's query in solution.sql. */
      notes: z.array(z.strictObject({ at: text, note: text })).min(1),
      ruled_out: z.array(text).default([]),
    }),
  ),
})

/** Evidence files: `01-witness-statement.md`, `02-parking-receipt.png`. */
export const EVIDENCE_FILE = /^(\d+)-([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|png|jpe?g|webp|avif|svg)$/

/** Case folders: `2027-01-04-the-missing-ledger` or `draft-the-missing-ledger`. */
export const CASE_FOLDER = /^(?:(\d{4}-\d{2}-\d{2})|draft)-([a-z0-9]+(?:-[a-z0-9]+)*)$/

/** Data files: `<source id>__<table>.sql`. */
export const DATA_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)__([a-z][a-z0-9_]*)\.sql$/

/** `z.prettifyError`-style messages, one per issue, with the path in front. */
export function zodMessages(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.map(String).join('.')
    return path ? `${path}: ${issue.message}` : issue.message
  })
}
