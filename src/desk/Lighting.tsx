import { SCENE, type Box } from './layout'
import { HOLO_LIGHT, POOL } from './light'

/** A little extra past the window's edges, so no edge ever shows. */
const MARGIN = 24

/**
 * Safari (and every iPad and iPhone browser, which all run WebKit) can't blend a layer with the tilted 3D
 * desk under it: the soft-light warmth lands only on the flat papers and leaves hard edges round them. So
 * WebKit gets the same light with plain see-through layers instead. `?light=flat` shows it anywhere.
 */
const FLAT_LIGHT =
  typeof navigator !== 'undefined' &&
  ((/AppleWebKit/.test(navigator.userAgent) &&
    !/Chrome\/|Chromium|Edg\//.test(navigator.userAgent)) ||
    new URLSearchParams(window.location.search).get('light') === 'flat')

/**
 * The desk light, in scene units: one warm lamp off-screen top left throwing a pool over the case
 * folders, the rest of the desk falling into deep brown-black, and the hologram glowing soft white in
 * its own light. Sits above the desk props and never takes clicks.
 *
 * `off` fades the light away (up close, the screen is its own light). Each layer fades on its own:
 * fading a wrapper instead would cut the blended layers off from the desk under them for the whole fade.
 *
 * The layers cover only what the window shows (`seen`, in scene units). Fading makes each one a layer the
 * browser draws on its own, at the camera's zoom: any bigger and large windows can't draw them in time
 * while the camera dives, leaving black blocks. `reach` is more of the desk to cover while the camera
 * looks there (the open case file up close), in scene units.
 */
export function Lighting({
  off = false,
  holo = true,
  seen,
  reach,
}: {
  off?: boolean
  /** The hologram is on, lighting the desk around the computer. */
  holo?: boolean
  seen: { width: number; height: number }
  reach?: Box
}) {
  let left = -Math.max(0, (seen.width - SCENE.width) / 2) - MARGIN
  let top = -Math.max(0, (seen.height - SCENE.height) / 2) - MARGIN
  let right = SCENE.width - left
  let bottom = SCENE.height - top
  if (reach) {
    left = Math.min(left, reach.x - MARGIN)
    top = Math.min(top, reach.y - MARGIN)
    right = Math.max(right, reach.x + reach.width + MARGIN)
    bottom = Math.max(bottom, reach.y + reach.height + MARGIN)
  }
  const at = (p: { x: number; y: number }) => `${p.x - left}px ${p.y - top}px`
  const layer: React.CSSProperties = {
    position: 'absolute',
    left,
    top,
    width: right - left,
    height: bottom - top,
    opacity: off ? 0 : 1,
    transition: 'opacity 0.8s cubic-bezier(0.5, 0, 0.2, 1)',
  }

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 [&>*]:motion-reduce:transition-none"
    >
      {/* Darkness: falls off gently and evenly from the pool, to a floor that keeps the far desk readable.
          The hologram is a light, so it is darkened far less. */}
      <div
        style={{
          ...layer,
          background: `radial-gradient(ellipse 1500px 1150px at ${at(POOL)}, rgba(8,4,2,0) 0%, rgba(8,4,2,0.16) 24%, rgba(7,3,1,0.42) 48%, rgba(5,2,1,0.6) 72%, rgba(3,1,0,0.74) 100%)`,
          maskImage: `radial-gradient(ellipse ${HOLO_LIGHT.rx}px ${HOLO_LIGHT.ry}px at ${at(HOLO_LIGHT)}, rgba(0,0,0,0.3), rgba(0,0,0,0.55) 60%, black 100%)`,
        }}
      />
      {/* Warmth in the pool: lifts and warms what the lamp falls on. */}
      <div
        className={FLAT_LIGHT ? undefined : 'mix-blend-soft-light'}
        style={{
          ...layer,
          background: FLAT_LIGHT
            ? `radial-gradient(circle at ${at(POOL)}, rgba(255,200,130,0.2) 0px, rgba(255,185,105,0.1) 320px, rgba(255,170,90,0) 680px)`
            : `radial-gradient(circle at ${at(POOL)}, rgba(255,196,120,0.85) 0px, rgba(255,180,100,0.4) 320px, rgba(255,170,90,0) 680px)`,
        }}
      />
      {/* A faint bloom where the lamp is brightest. */}
      <div
        className={FLAT_LIGHT ? undefined : 'mix-blend-screen'}
        style={{
          ...layer,
          background: `radial-gradient(circle at ${at(POOL)}, rgba(255,214,160,${FLAT_LIGHT ? 0.06 : 0.1}) 0px, rgba(255,214,160,0) 420px)`,
        }}
      />
      {/* The hologram's soft white spill onto the desk around the computer. */}
      <div
        className={FLAT_LIGHT ? undefined : 'mix-blend-screen'}
        style={{
          ...layer,
          opacity: off || !holo ? 0 : 1,
          background: `radial-gradient(ellipse ${HOLO_LIGHT.rx * 1.15}px ${HOLO_LIGHT.ry * 1.25}px at ${at(HOLO_LIGHT)}, rgba(235,240,245,${FLAT_LIGHT ? 0.05 : 0.1}), rgba(235,240,245,0) 100%)`,
        }}
      />
    </div>
  )
}
