import { SCENE } from './layout'

const WOOD_URL = `${import.meta.env.BASE_URL}art/desk/wood.webp`

/**
 * The desk top: the wood photo, darkened. It reaches past the 1600×900 scene just far enough to fill the
 * window (`seen`, in scene units) once the desk plane is tilted, with some to spare.
 *
 * No bigger than that: the desk plane is drawn at the camera's zoom, and a big window zoomed into the
 * computer can't draw a huge surface in time on the way back out (it flashes black).
 */
export function DeskSurface({ seen }: { seen: { width: number; height: number } }) {
  // The tilt narrows the far (top) edge by a few percent; 8% each way more than covers it.
  const width = Math.max(seen.width, SCENE.width) * 1.16
  const height = Math.max(seen.height, SCENE.height) * 1.16
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        left: (SCENE.width - width) / 2,
        top: (SCENE.height - height) / 2,
        width,
        height,
        backgroundColor: '#2a170b',
        backgroundImage: `linear-gradient(rgba(14,7,3,0.5), rgba(14,7,3,0.5)), url("${WOOD_URL}")`,
        backgroundSize: '100% 100%, 3000px 1500px',
        // Pinned to the scene, so the grain stays put whatever the window's size.
        backgroundPosition: `0 0, ${(width - 3000) / 2}px ${(height - 1800) / 2}px`,
        backgroundRepeat: 'no-repeat, repeat-y',
      }}
    />
  )
}
