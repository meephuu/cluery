import { describe, expect, it } from 'vitest'
import { clockTime, formatDuration, openAndClose } from './closing'

describe('formatDuration', () => {
  it('writes seconds, minutes and hours the way the memo does', () => {
    expect(formatDuration(0)).toBe('0 s')
    expect(formatDuration(42_400)).toBe('42 s')
    expect(formatDuration(14 * 60_000 + 2_000)).toBe('14 min 02 s')
    expect(formatDuration(3_600_000 + 4 * 60_000 + 30_000)).toBe('1 h 04 min')
  })

  it('never goes below zero', () => {
    expect(formatDuration(-5_000)).toBe('0 s')
  })
})

describe('openAndClose', () => {
  const at = (day: number, h: number, m: number) => new Date(2027, 0, day, h, m).getTime()

  it('writes clock times for a case solved the same day', () => {
    expect(openAndClose(at(4, 9, 41), at(4, 10, 5))).toEqual(['09:41', '10:05'])
  })

  it('adds the day when the case took more than one', () => {
    expect(openAndClose(at(4, 21, 41), at(6, 8, 5))).toEqual([
      'Mon 4 Jan, 21:41',
      'Wed 6 Jan, 08:05',
    ])
  })
})

describe('clockTime', () => {
  it('writes a 24-hour clock time with leading zeros', () => {
    expect(clockTime(new Date(2027, 0, 4, 9, 5).getTime())).toBe('09:05')
    expect(clockTime(new Date(2027, 0, 4, 21, 41).getTime())).toBe('21:41')
  })
})
