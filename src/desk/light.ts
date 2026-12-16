// The desk's one light source and the shadows it casts. All positions are in scene units.
import { COMPUTER_BOX, LAYOUT, type Box } from './layout'

/** The desk lamp: off-screen, above and left of the scene. */
export const LAMP = { x: 140, y: -320 } as const

/** Centre of the warm pool the lamp throws on the desk: over the case folders. */
export const POOL = { x: 470, y: 360 } as const

/** The hologram, the only other light: it must not be darkened, and it spills soft teal around it. */
export const HOLO_LIGHT = {
  x: LAYOUT.hologram.x + LAYOUT.hologram.width / 2,
  y: LAYOUT.hologram.y + LAYOUT.hologram.height / 2,
  rx: LAYOUT.hologram.width * 0.62,
  ry: (COMPUTER_BOX.height * 0.75) | 0,
} as const

/**
 * A drop shadow cast away from the lamp. Objects further from the lamp throw longer, softer, fainter
 * shadows; a lifted object (hovered) throws a longer, softer one than one lying flat.
 */
export function castShadow(box: Box, { lifted = false, height = 1 } = {}): string {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const dx = cx - LAMP.x
  const dy = cy - LAMP.y
  const dist = Math.hypot(dx, dy)
  const reach = (8 + dist * 0.012) * height * (lifted ? 2 : 1)
  const x = (dx / dist) * reach
  const y = (dy / dist) * reach
  const blur = reach * (lifted ? 1.1 : 0.8)
  const alpha = Math.max(0.35, 0.72 - dist / 4000) * (lifted ? 0.8 : 1)
  return `drop-shadow(${x.toFixed(1)}px ${y.toFixed(1)}px ${blur.toFixed(1)}px rgba(6,3,1,${alpha.toFixed(2)}))`
}
