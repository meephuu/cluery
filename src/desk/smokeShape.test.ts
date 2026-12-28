import { describe, expect, it } from 'vitest'
import { density, drift } from './smokeShape'

const TIMES = Array.from({ length: 200 }, (_, i) => i * 0.7)

describe('the smoke', () => {
  it('always starts at the ember, as one thread', () => {
    for (const t of TIMES)
      for (const thread of [0, 0.5, 1]) expect(drift(0, thread, t)).toBeCloseTo(0)
  })

  it('stays within its canvas', () => {
    for (const t of TIMES)
      for (let h = 0; h <= 1; h += 0.05)
        for (const thread of [0, 1]) expect(Math.abs(drift(h, thread, t))).toBeLessThan(45)
  })

  it('fades to nothing at both ends', () => {
    expect(density(0)).toBe(0)
    expect(density(1)).toBe(0)
    expect(density(0.1)).toBeGreaterThan(0.5)
  })
})
