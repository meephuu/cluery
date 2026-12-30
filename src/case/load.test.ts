// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  archiveCases,
  caseLabel,
  fromArchive,
  LAUNCH_CASES,
  localDate,
  pickCase,
  readOverrides,
} from './load'
import { CASE_FORMAT_VERSION, type Schedule, type ScheduleEntry } from './types'

const entry = (id: string, date: string | null): ScheduleEntry => ({
  id,
  number: 1,
  date,
  title: id,
  difficulty: 1,
  tagline: '',
})
const schedule = (...cases: ScheduleEntry[]): Schedule => ({
  formatVersion: CASE_FORMAT_VERSION,
  cases,
})

describe('the archive', () => {
  const s = schedule(
    ...[
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
      '2027-01-04',
      '2027-01-11',
      '2027-01-18',
      '2027-01-25',
      '2027-02-01',
      '2027-02-08',
    ].map((date, i) => ({ ...entry(`c${i + 1}`, date), number: i + 1 })),
    { ...entry('draft', null), number: 10 },
  )
  const ids = (today: string) => archiveCases(s, today).map((c) => c.id)

  it('holds every launch case from the first day, but later cases only from their week on', () => {
    expect(LAUNCH_CASES).toBe(8)
    expect(ids('2026-12-10')).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'])
    expect(ids('2027-02-07')).not.toContain('c9')
    expect(ids('2027-02-08')).toContain('c9')
  })

  it('has this week’s case in front, then the rest by number', () => {
    expect(ids('2027-01-20')).toEqual(['c6', 'c1', 'c2', 'c3', 'c4', 'c5', 'c7', 'c8'])
  })

  it('gives out what is in it, this week’s case as itself', () => {
    expect(fromArchive(s, '2027-01-04', 'c5')).toMatchObject({ kind: 'archive' })
    expect(fromArchive(s, '2027-01-04', 'c4')).toMatchObject({ kind: 'weekly' })
    expect(fromArchive(s, '2027-01-04', 'c9')).toBeUndefined()
    expect(fromArchive(s, '2027-01-04', 'draft')).toBeUndefined()
  })
})

describe('pickCase', () => {
  it('keeps the weekly case on the desk from Monday to Sunday', () => {
    const s = schedule(entry('a', '2027-01-04'), entry('b', '2027-01-11'), entry('c', '2027-01-18'))
    for (const day of ['2027-01-11', '2027-01-14', '2027-01-17']) {
      expect(pickCase(s, day)).toMatchObject({ entry: { id: 'b' }, kind: 'weekly' })
    }
    expect(pickCase(s, '2027-01-10')?.entry.id).toBe('a')
    expect(pickCase(s, '2027-01-18')?.entry.id).toBe('c')
  })

  it('has no case before the first one comes out', () => {
    expect(pickCase(schedule(entry('first', '2027-01-04')), '2027-01-03')).toBeUndefined()
  })

  it('reopens past cases as Cold Cases, oldest first, one a week', () => {
    const s = schedule(
      entry('a', '2027-01-04'),
      entry('b', '2027-01-11'),
      entry('future', '2027-03-01'),
    )
    const weeks = ['2027-01-18', '2027-01-25', '2027-02-01'].map((d) => pickCase(s, d))
    expect(weeks.map((p) => p?.entry.id)).toEqual(['a', 'b', 'a'])
    expect(weeks.every((p) => p?.kind === 'cold')).toBe(true)
    expect(pickCase(s, '2027-01-24')).toEqual(pickCase(s, '2027-01-18'))
  })

  it('never reopens a future case', () => {
    const s = schedule(
      entry('past', '2027-01-04'),
      entry('f1', '2027-03-01'),
      entry('f2', '2027-03-08'),
    )
    for (const day of ['2027-01-11', '2027-01-20', '2027-02-01', '2027-02-28']) {
      expect(pickCase(s, day)).toMatchObject({ entry: { id: 'past' }, kind: 'cold' })
    }
  })

  it('falls back to the first draft when no case is due or past', () => {
    const s = schedule(entry('future', '2027-02-01'), entry('draft', null), entry('draft2', null))
    expect(pickCase(s, '2027-01-04')).toMatchObject({ entry: { id: 'draft' }, kind: 'draft' })
  })

  it('finds nothing in an empty schedule', () => {
    expect(pickCase(schedule(), '2027-01-04')).toBeUndefined()
  })

  it('forces a case by id, its kind following its date', () => {
    const s = schedule(entry('old', '2026-12-28'), entry('now', '2027-01-04'), entry('draft', null))
    expect(pickCase(s, '2027-01-04', 'old')).toMatchObject({ entry: { id: 'old' }, kind: 'cold' })
    expect(pickCase(s, '2027-01-04', 'draft')).toMatchObject({
      entry: { id: 'draft' },
      kind: 'draft',
    })
    expect(pickCase(s, '2027-01-04', 'missing')?.entry.id).toBe('now')
  })
})

describe('readOverrides', () => {
  it('reads ?date= and ?case=', () => {
    expect(readOverrides('?date=2027-01-04&case=canal-street-job')).toEqual({
      date: '2027-01-04',
      caseId: 'canal-street-job',
    })
  })

  it('ignores a malformed date and empty values', () => {
    expect(readOverrides('?date=tomorrow&case=')).toEqual({})
    expect(readOverrides('')).toEqual({})
  })
})

describe('helpers', () => {
  it('formats the local date and the case label', () => {
    expect(localDate(new Date(2027, 0, 4, 23, 30))).toBe('2027-01-04')
    expect(caseLabel(7)).toBe('Case #007')
  })
})
