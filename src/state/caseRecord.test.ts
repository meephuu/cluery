// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { caseRecord } from './caseRecord'
import type { CaseProgress } from './progress'

const desk = {
  folderFrom: { x: 0, y: 0, width: 1, height: 1 },
  folderShut: false,
  computerOn: false,
  notebookAt: { x: 0, y: 0, width: 1, height: 1 },
}

describe('caseRecord', () => {
  it('is new until the case file is opened', () => {
    expect(caseRecord(undefined)).toMatchObject({ status: 'new', wrong: 0, hintsRead: 0 })
    expect(caseRecord({ desk }).status).toBe('new')
    expect(caseRecord({ desk: { ...desk, openedAt: 1 } }).status).toBe('open')
  })

  it('is closed once the report is accepted, with how it went', () => {
    const solved: CaseProgress = {
      desk: { ...desk, openedAt: 1 },
      playedMs: 60_000,
      report: { answer: 'x', signed: true, status: 'accepted', wrong: 2 },
      investigation: { tables: [], warrants: [], checkpoints: {}, queriesRun: 9, hintsRead: 1 },
    }
    expect(caseRecord(solved)).toEqual({
      status: 'closed',
      playedMs: 60_000,
      wrong: 2,
      hintsRead: 1,
    })
  })

  it('is unsolved once the player gave up on it', () => {
    const report = { answer: '', signed: false, status: 'unsolved' as const, wrong: 1 }
    expect(caseRecord({ desk: { ...desk, openedAt: 1 }, report })).toMatchObject({
      status: 'unsolved',
      wrong: 1,
    })
  })
})
