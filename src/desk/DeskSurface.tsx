import { SCENE, type Box } from './layout'

const WOOD_URL = `${import.meta.env.BASE_URL}art/desk/wood.webp`

/**
 * The desk top: the wood photo, darkened. It reaches past the 1600×900 scene just far enough to fill the
 * window (`seen`, in scene units) once the desk plane is tilted, with some to spare.
 *
 * No bigger than that: the desk plane is drawn at the camera's zoom, and a big window zoomed into the
 * computer can't draw a huge surface in time on the way back out (it flashes black). `reach` is more of
 * the desk to cover while the camera looks there (the open case file up close), in scene units.
 */
export function DeskSurface({
  seen,
  reach,
}: {
  seen: { width: number; height: number }
  reach?: Box
}) {
  // The tilt narrows the far (top) edge by a few percent; 8% each way more than covers it.
  const baseWidth = Math.max(seen.width, SCENE.width) * 1.16
  const baseHeight = Math.max(seen.height, SCENE.height) * 1.16
  let left = (SCENE.width - baseWidth) / 2
  let top = (SCENE.height - baseHeight) / 2
  let right = left + baseWidth
  let bottom = top + baseHeight
  if (reach) {
    const m = 0.08 * Math.max(reach.width, reach.height)
    left = Math.min(left, reach.x - m)
    top = Math.min(top, reach.y - m)
    right = Math.max(right, reach.x + reach.width + m)
    bottom = Math.max(bottom, reach.y + reach.height + m)
  }
  const width = right - left
  const height = bottom - top
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        left,
        top,
        width,
        height,
        backgroundColor: '#2a170b',
        backgroundImage: `linear-gradient(rgba(14,7,3,0.5), rgba(14,7,3,0.5)), url("${WOOD_URL}")`,
        backgroundSize: '100% 100%, 3000px 1500px',
        // Pinned to the scene, so the grain stays put whatever the window's size.
        backgroundPosition: `0 0, ${(SCENE.width - 3000) / 2 - left}px ${(SCENE.height - 1800) / 2 - top}px`,
        backgroundRepeat: 'no-repeat, repeat-y',
      }}
    />
  )
}
