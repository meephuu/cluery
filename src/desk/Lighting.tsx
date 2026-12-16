import { HOLO_LIGHT, POOL } from './light'

/** How far the light layer reaches past the scene, so letterboxed windows are lit (and dark) too. */
const PAD = { x: 1400, y: 1000 }
const at = (p: { x: number; y: number }) => `${p.x + PAD.x}px ${p.y + PAD.y}px`

/**
 * The desk light, in scene units: one warm lamp off-screen top left throwing a pool over the case
 * folders, the rest of the desk falling into deep brown-black, and the hologram glowing soft teal in
 * its own light. Sits above the desk props and never takes clicks.
 */
export function Lighting() {
  const layer: React.CSSProperties = {
    position: 'absolute',
    left: -PAD.x,
    top: -PAD.y,
    width: 1600 + PAD.x * 2,
    height: 900 + PAD.y * 2,
  }

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* Darkness: falls off from the pool. The hologram is a light, so it is darkened far less. */}
      <div
        style={{
          ...layer,
          background: `radial-gradient(ellipse 1250px 1000px at ${at(POOL)}, rgba(8,4,2,0) 0%, rgba(8,4,2,0.2) 26%, rgba(7,3,1,0.62) 52%, rgba(5,2,1,0.86) 76%, rgba(3,1,0,0.95) 100%)`,
          maskImage: `radial-gradient(ellipse ${HOLO_LIGHT.rx}px ${HOLO_LIGHT.ry}px at ${at(HOLO_LIGHT)}, rgba(0,0,0,0.3), rgba(0,0,0,0.55) 60%, black 100%)`,
        }}
      />
      {/* Warmth in the pool: lifts and warms what the lamp falls on. */}
      <div
        className="mix-blend-soft-light"
        style={{
          ...layer,
          background: `radial-gradient(circle at ${at(POOL)}, rgba(255,196,120,0.85) 0px, rgba(255,180,100,0.4) 320px, rgba(255,170,90,0) 680px)`,
        }}
      />
      {/* A faint bloom where the lamp is brightest. */}
      <div
        className="mix-blend-screen"
        style={{
          ...layer,
          background: `radial-gradient(circle at ${at(POOL)}, rgba(255,214,160,0.10) 0px, rgba(255,214,160,0) 420px)`,
        }}
      />
      {/* The hologram's soft teal spill onto the desk around the computer. */}
      <div
        className="mix-blend-screen"
        style={{
          ...layer,
          background: `radial-gradient(ellipse ${HOLO_LIGHT.rx * 1.15}px ${HOLO_LIGHT.ry * 1.25}px at ${at(HOLO_LIGHT)}, rgba(143,227,214,0.10), rgba(143,227,214,0) 100%)`,
        }}
      />
    </div>
  )
}
