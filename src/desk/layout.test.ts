// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cameraOn, LAYOUT, SCENE } from './layout'

describe('cameraOn', () => {
  it('brings the box to the middle of the scene, filling it', () => {
    const box = LAYOUT.hologram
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
