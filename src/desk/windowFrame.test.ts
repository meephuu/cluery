// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { moveFrame, resizeFrame, restoreUnder, TASKBAR_HEIGHT, type Frame } from './windowFrame'

const area = { width: 1600, height: 900 }
const min = { width: 500, height: 300 }
const at: Frame = { x: 200, y: 100, width: 800, height: 500 }

describe('resizeFrame', () => {
  it('pulls the right and bottom edges, leaving the top left corner put', () => {
    expect(resizeFrame(at, { right: true, bottom: true }, 120, 60, min, area)).toEqual({
      x: 200,
      y: 100,
      width: 920,
      height: 560,
    })
  })

  it('pulls the left and top edges, leaving the bottom right corner put', () => {
    const f = resizeFrame(at, { left: true, top: true }, -50, -40, min, area)
    expect(f).toEqual({ x: 150, y: 60, width: 850, height: 540 })
    expect(f.x + f.width).toBe(at.x + at.width)
    expect(f.y + f.height).toBe(at.y + at.height)
  })

  it('never shrinks below the minimum, from either side', () => {
    expect(resizeFrame(at, { right: true, bottom: true }, -900, -900, min, area)).toMatchObject({
      width: 500,
      height: 300,
    })
    const f = resizeFrame(at, { left: true, top: true }, 900, 900, min, area)
    expect(f).toEqual({ x: 500, y: 300, width: 500, height: 300 })
  })

  it('never grows past the screen or under the taskbar', () => {
    const f = resizeFrame(at, { right: true, bottom: true }, 5000, 5000, min, area)
    expect(f.x + f.width).toBe(area.width)
    expect(f.y + f.height).toBe(area.height - TASKBAR_HEIGHT)
    expect(resizeFrame(at, { top: true }, 0, -5000, min, area).y).toBe(0)
  })
})

describe('moveFrame', () => {
  it('moves the window and keeps its title bar reachable', () => {
    expect(moveFrame(at, 30, 20, area)).toMatchObject({ x: 230, y: 120, width: 800 })
    expect(moveFrame(at, 0, -500, area).y).toBe(0)
    const off = moveFrame(at, 5000, 5000, area)
    expect(off.x).toBe(area.width - 120)
    expect(off.y).toBeLessThan(area.height - TASKBAR_HEIGHT)
  })
})

describe('restoreUnder', () => {
  it('puts the restored window under the pointer, in proportion along its title bar', () => {
    // A quarter of the way across the screen: a quarter of the way along the restored title bar.
    const f = restoreUnder(at, { x: 400, y: 17 }, area, 34)
    expect(f.width).toBe(800)
    expect(f.x).toBe(200)
    expect(f.y).toBe(0)
  })
})
