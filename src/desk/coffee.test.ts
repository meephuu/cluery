// @vitest-environment node
import { describe, expect, it } from 'vitest'
import script from '../../scripts/art/mug.py?raw'
import { LEVELS, pictureAt, pictureSpot } from './coffee'

describe('the coffee', () => {
  it('goes from the first picture to the last as the mug fills', () => {
    expect(pictureAt(0)).toBe(0)
    expect(pictureAt(1)).toBe(LEVELS.length - 1)
    for (const [i, level] of LEVELS.entries()) expect(pictureAt(level)).toBeCloseTo(i)
    expect(pictureAt(0.4)).toBeCloseTo(8.5)
  })

  it('finds each picture in the file, four to a row', () => {
    expect(pictureSpot(0)).toBe('0% 0%')
    expect(pictureSpot(3)).toBe('100% 0%')
    expect(pictureSpot(12)).toBe('0% 100%')
    expect(pictureSpot(99)).toBe(pictureSpot(15))
  })

  it('has the pictures the art script draws', () => {
    const drawn = /^LEVELS = \[(.*)\]$/m.exec(script)?.[1]?.split(',').map(Number)
    expect(drawn).toEqual(LEVELS)
  })
})
