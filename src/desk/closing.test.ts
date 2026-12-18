import { describe, expect, it } from 'vitest'
import { clockTime, formatDuration } from './closing'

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

describe('clockTime', () => {
  it('writes a 24-hour clock time with leading zeros', () => {
    expect(clockTime(new Date(2027, 0, 4, 9, 5).getTime())).toBe('09:05')
    expect(clockTime(new Date(2027, 0, 4, 21, 41).getTime())).toBe('21:41')
  })
})
