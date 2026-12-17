// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { caseLabel, localDate, pickCase } from './load'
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

describe('pickCase', () => {
  it('takes the latest scheduled case up to today', () => {
    const s = schedule(entry('a', '2027-01-03'), entry('b', '2027-01-04'), entry('c', '2027-01-05'))
    expect(pickCase(s, '2027-01-04')?.id).toBe('b')
  })

  it('falls back to the first draft when nothing is due', () => {
    const s = schedule(entry('future', '2027-02-01'), entry('draft', null))
    expect(pickCase(s, '2027-01-04')?.id).toBe('draft')
  })

  it('finds nothing in an empty schedule', () => {
    expect(pickCase(schedule(), '2027-01-04')).toBeUndefined()
  })
})

describe('helpers', () => {
  it('formats the local date and the case label', () => {
    expect(localDate(new Date(2027, 0, 4, 23, 30))).toBe('2027-01-04')
    expect(caseLabel(7)).toBe('Case #007')
  })
})
