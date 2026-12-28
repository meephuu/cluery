// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  bounds,
  cameraCover,
  cameraFit,
  cameraOn,
  cameraSees,
  COMPUTER_BOX,
  DESKTOP_ART,
  HOLOGRAM,
  HOLOGRAM_PANEL,
  LAYOUT,
  NOTEBOOK_BLOCKED,
  overlaps,
  SCENE,
} from './layout'

describe('cameraOn', () => {
  it('brings the box to the middle of the scene, filling it', () => {
    const box = HOLOGRAM
    const { x, y, scale } = cameraOn(box, 1)
    // Motion applies translate, then scale, around the scene centre.
    const centre = { x: SCENE.width / 2, y: SCENE.height / 2 }
    const map = (px: number, py: number) => ({
      x: centre.x + scale * (px - centre.x) + x,
      y: centre.y + scale * (py - centre.y) + y,
    })
    const mid = map(box.x + box.width / 2, box.y + box.height / 2)
    expect(mid.x).toBeCloseTo(centre.x)
    expect(mid.y).toBeCloseTo(centre.y)
    // The limiting side exactly fills the scene.
    expect(
      Math.max((box.width * scale) / SCENE.width, (box.height * scale) / SCENE.height),
    ).toBeCloseTo(1)
  })
})

describe('bounds', () => {
  it('is the box itself when not turned', () => {
    expect(bounds({ x: 10, y: 20, width: 30, height: 40 })).toEqual({
      x: 10,
      y: 20,
      width: 30,
      height: 40,
    })
  })

  it('covers a turned box, around the same centre', () => {
    const b = bounds({ x: 0, y: 0, width: 100, height: 50, rotate: 90 })
    expect(b.width).toBeCloseTo(50)
    expect(b.height).toBeCloseTo(100)
    expect(b.x + b.width / 2).toBeCloseTo(50)
    expect(b.y + b.height / 2).toBeCloseTo(25)
  })
})

describe('overlaps', () => {
  it('tells overlapping boxes from boxes that only touch', () => {
    const a = { x: 0, y: 0, width: 10, height: 10 }
    expect(overlaps(a, { x: 5, y: 5, width: 10, height: 10 })).toBe(true)
    expect(overlaps(a, { x: 10, y: 0, width: 10, height: 10 })).toBe(false)
  })

  it('keeps the weekly folder clear of the occupied desk', () => {
    expect(overlaps(bounds(LAYOUT.weeklyFolder), COMPUTER_BOX)).toBe(false)
  })

  it('keeps the computer clear of the props around it, and its hologram on the stage', () => {
    const props = [
      LAYOUT.ashtray,
      LAYOUT.archive,
      bounds(LAYOUT.welcome),
      LAYOUT.mug,
      bounds(LAYOUT.newspaper),
    ]
    for (const prop of props) expect(overlaps(COMPUTER_BOX, prop)).toBe(false)
    expect(overlaps(LAYOUT.archive, LAYOUT.ashtray)).toBe(false)
    expect(overlaps(bounds(LAYOUT.welcome), bounds(LAYOUT.weeklyFolder))).toBe(false)
    expect(HOLOGRAM.y).toBeGreaterThanOrEqual(0)
  })
})

describe('the hologram', () => {
  it('stands up as a 16:9 panel and leans back to look shorter from above', () => {
    expect(HOLOGRAM_PANEL.width / HOLOGRAM_PANEL.height).toBeCloseTo(
      DESKTOP_ART.width / DESKTOP_ART.height,
    )
    expect(HOLOGRAM.height).toBeLessThan(HOLOGRAM_PANEL.height * 0.7)
    // Both rest on the slot.
    expect(HOLOGRAM.y + HOLOGRAM.height).toBeCloseTo(HOLOGRAM_PANEL.y + HOLOGRAM_PANEL.height)
  })
})

describe('cameraCover', () => {
  it('grows the box until it covers the whole view, whatever its shape', () => {
    for (const view of [
      { width: 1600, height: 900 },
      { width: 1600, height: 1100 },
      { width: 2100, height: 900 },
    ]) {
      const { scale } = cameraCover(HOLOGRAM_PANEL, view)
      expect(HOLOGRAM_PANEL.width * scale).toBeGreaterThanOrEqual(view.width - 0.001)
      expect(HOLOGRAM_PANEL.height * scale).toBeGreaterThanOrEqual(view.height - 0.001)
      // ...and no more than that: one side fits exactly.
      expect(
        Math.min(
          (HOLOGRAM_PANEL.width * scale) / view.width,
          (HOLOGRAM_PANEL.height * scale) / view.height,
        ),
      ).toBeCloseTo(1)
    }
  })
})

describe('the notebook', () => {
  it('starts on free desk, wholly on the scene', () => {
    const b = bounds(LAYOUT.notebook)
    expect(NOTEBOOK_BLOCKED.some((z) => overlaps(b, z))).toBe(false)
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(SCENE.width)
    expect(b.y + b.height).toBeLessThanOrEqual(SCENE.height)
  })
})

describe('cameraFit and cameraSees', () => {
  const view = { width: 1600, height: 900 }

  it('fits the whole box in the window, centred', () => {
    const box = { x: -380, y: 40, width: 1160, height: 830 }
    const camera = cameraFit(box, view, 1)
    const seen = cameraSees(camera, view)
    expect(seen.x + seen.width / 2).toBeCloseTo(box.x + box.width / 2)
    expect(seen.y + seen.height / 2).toBeCloseTo(box.y + box.height / 2)
    expect(seen.x).toBeLessThanOrEqual(box.x + 1e-9)
    expect(seen.y).toBeLessThanOrEqual(box.y + 1e-9)
    expect(seen.x + seen.width).toBeGreaterThanOrEqual(box.x + box.width - 1e-9)
    expect(seen.y + seen.height).toBeGreaterThanOrEqual(box.y + box.height - 1e-9)
  })

  it('sees just the window at the home camera', () => {
    expect(cameraSees({ x: 0, y: 0, scale: 1 }, view)).toEqual({ x: 0, y: 0, ...view })
  })
})
