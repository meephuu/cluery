import { beforeAll, describe, expect, it } from 'vitest'
import { CASE_FORMAT_VERSION, type CaseBundle } from '../case/types'
import { hashAnswer, normaliseAnswer } from '../lib/answers'
import type { QueryResult, SqlValue } from '../sql'
import { closeness, EVIDENCE_SHARE, findsAnswer } from './closeness'

let bundle: CaseBundle

beforeAll(async () => {
  bundle = {
    formatVersion: CASE_FORMAT_VERSION,
    id: 'test-case',
    number: 7,
    date: null,
    title: 'The Test',
    difficulty: 1,
    concepts: ['select'],
    tagline: '',
    briefing: '',
    evidence: [],
    sources: [],
    keyTables: ['vehicles', 'rentals', 'calls'],
    hints: [],
    objectives: [
      { id: 'plate', prompt: '', accept: 'plate', answerHashes: [], unlocks: ['quickline'] },
      {
        id: 'main',
        prompt: '',
        accept: 'name',
        answerHashes: [
          await hashAnswer('test-case', 'main', normaliseAnswer('Nora Quill', 'name')!),
        ],
        unlocks: [],
      },
    ],
  }
})

const granted = { plate: { status: 'granted' as const, wrong: 0 } }
const result = (columns: string[], ...rows: SqlValue[][]): QueryResult => ({
  results: [{ sql: '', columns, rows, rowCount: rows.length, truncated: false, rowsModified: 0 }],
  durationMs: 0,
})

describe('closeness', () => {
  it('starts at nothing and rises with the tables the case needs and the warrants', () => {
    const at = (tables: string[], checkpoints = {}) =>
      closeness(bundle, { tables, checkpoints, found: false })
    expect(at([])).toBe(0)
    expect(at(['taps', 'residents'])).toBe(0) // not needed
    expect(at(['vehicles'])).toBeCloseTo(EVIDENCE_SHARE / 4)
    expect(at(['vehicles'], { plate: { status: 'denied', wrong: 1 } })).toBeCloseTo(
      EVIDENCE_SHARE / 4,
    )
    expect(at(['vehicles', 'rentals', 'calls'], granted)).toBeCloseTo(EVIDENCE_SHARE)
  })

  it('is full once the answer is found, and empty with no case', () => {
    expect(closeness(bundle, { tables: [], checkpoints: {}, found: true })).toBe(1)
    expect(closeness(undefined, { tables: [], checkpoints: {}, found: false })).toBe(0)
  })
})

describe('findsAnswer', () => {
  it('notices a column that holds only the answer', async () => {
    const one = result(['id', 'name'], [4, 'Nora Quill'])
    expect(await findsAnswer(bundle, granted, one)).toBe(true)
    const twice = result(['name'], ['Nora Quill'], ['nora quill'])
    expect(await findsAnswer(bundle, granted, twice)).toBe(true)
  })

  it('ignores the answer in a longer list, wrong names and empty results', async () => {
    const list = result(['name'], ['Nora Quill'], ['Tomas Vey'])
    expect(await findsAnswer(bundle, granted, list)).toBe(false)
    expect(await findsAnswer(bundle, granted, result(['name'], ['Tomas Vey']))).toBe(false)
    expect(await findsAnswer(bundle, granted, result(['name']))).toBe(false)
    expect(await findsAnswer(bundle, granted, result(['name'], [null]))).toBe(false)
  })

  it('waits for the warrants: the culprit may be on file from the start', async () => {
    expect(await findsAnswer(bundle, {}, result(['name'], ['Nora Quill']))).toBe(false)
  })
})
