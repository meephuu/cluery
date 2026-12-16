// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkAnswer, hashAnswer, normaliseAnswer } from './answers'

describe('normaliseAnswer', () => {
  it('text: trims, lower-cases and collapses spaces', () => {
    expect(normaliseAnswer('  The  Blue\tLantern ', 'text')).toBe('the blue lantern')
    expect(normaliseAnswer('   ', 'text')).toBeNull()
  })

  it('name: strips titles, punctuation and accents', () => {
    expect(normaliseAnswer('Dr. Arthur Penn', 'name')).toBe('arthur penn')
    expect(normaliseAnswer('mrs  arthur   PENN', 'name')).toBe('arthur penn')
    expect(normaliseAnswer("Siobhan O'Brien", 'name')).toBe('siobhan obrien')
    expect(normaliseAnswer('Mary-Jane Lisle', 'name')).toBe('mary jane lisle')
    expect(normaliseAnswer('José Ruiz', 'name')).toBe('jose ruiz')
    // a lone title is kept: it might be the whole answer
    expect(normaliseAnswer('Dr', 'name')).toBe('dr')
  })

  it('number: ignores separators and currency, rejects non-numbers', () => {
    expect(normaliseAnswer('1,200', 'number')).toBe('1200')
    expect(normaliseAnswer('$1 200.50', 'number')).toBe('1200.5')
    expect(normaliseAnswer('-0', 'number')).toBe('0')
    expect(normaliseAnswer('007', 'number')).toBe('7')
    expect(normaliseAnswer('twelve', 'number')).toBeNull()
    expect(normaliseAnswer('1.2.3', 'number')).toBeNull()
  })

  it('plate: upper-cases and drops spaces and dashes', () => {
    expect(normaliseAnswer('hrw-4471', 'plate')).toBe('HRW4471')
    expect(normaliseAnswer(' HRW 44 71 ', 'plate')).toBe('HRW4471')
  })

  it('date: reads ISO, datetimes and written-out dates', () => {
    expect(normaliseAnswer('2027-01-04', 'date')).toBe('2027-01-04')
    expect(normaliseAnswer('2027/1/4', 'date')).toBe('2027-01-04')
    expect(normaliseAnswer('2027-01-04 22:15:00', 'date')).toBe('2027-01-04')
    expect(normaliseAnswer('4 January 2027', 'date')).toBe('2027-01-04')
    expect(normaliseAnswer('Jan 4th, 2027', 'date')).toBe('2027-01-04')
    expect(normaliseAnswer('2027-02-30', 'date')).toBeNull()
    expect(normaliseAnswer('04/01/2027', 'date')).toBeNull()
    expect(normaliseAnswer('soon', 'date')).toBeNull()
  })
})

describe('hashAnswer and checkAnswer', () => {
  it('hashes deterministically, salted by case and objective', async () => {
    const hash = await hashAnswer('case-a', 'main', 'arthur penn')
    expect(hash).toMatch(/^sha256:[0-9a-f]{64}$/)
    expect(await hashAnswer('case-a', 'main', 'arthur penn')).toBe(hash)
    expect(await hashAnswer('case-b', 'main', 'arthur penn')).not.toBe(hash)
    expect(await hashAnswer('case-a', 'car', 'arthur penn')).not.toBe(hash)
  })

  it('checks a player answer against the hashes', async () => {
    const objective = {
      id: 'main',
      accept: 'name' as const,
      answerHashes: [await hashAnswer('case-a', 'main', 'arthur penn')],
    }
    expect(await checkAnswer('case-a', objective, 'Mr. Arthur Penn')).toBe('correct')
    expect(await checkAnswer('case-a', objective, 'Vera Lisle')).toBe('wrong')
    expect(await checkAnswer('case-a', objective, '  ')).toBe('unreadable')
  })
})
