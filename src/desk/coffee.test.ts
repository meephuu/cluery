// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { coffeePath, MUG, surfaceRadius } from './coffee'

/** The points the outline runs through. */
const edge = (level: number) =>
  [...coffeePath(level).matchAll(/(-?[\d.]+) (-?[\d.]+)(?=C|Z)/g)].map(([, x, y]) => ({
    x: Number(x),
    y: Number(y),
  }))
const fromMiddle = (p: { x: number; y: number }) => Math.hypot(p.x - MUG.x, p.y - MUG.y)

describe('the coffee', () => {
  it('is a puddle on the floor at first, leaving part of it bare', () => {
    const at = edge(0)
    expect(Math.max(...at.map(fromMiddle))).toBeLessThanOrEqual(MUG.floor + 0.5)
    expect(Math.min(...at.map(fromMiddle))).toBeLessThan(MUG.floor / 3)
  })

  it('fills the mug from wall to wall once it covers the floor, and rises to just under the rim', () => {
    for (const level of [0.35, 0.5, 1])
      for (const p of edge(level)) expect(fromMiddle(p)).toBeCloseTo(surfaceRadius(level), 1)
    expect(surfaceRadius(0.35)).toBe(MUG.floor)
    expect(surfaceRadius(0.6)).toBeGreaterThan(surfaceRadius(0.4))
    expect(surfaceRadius(1)).toBeLessThan(MUG.inside)
  })
})
