import { useReducedMotion } from 'motion/react'

/**
 * Simple first pass at the desk light (the full pass is roadmap #t7): a warm lamp pool from off-screen
 * top left, blind stripes across the desk, a vignette, and the hologram's soft teal spill.
 * Covers the whole window, above the props, and never takes clicks.
 */
export function Lighting() {
  const reduce = useReducedMotion()
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
      {/* Lamp pool: warm, readable, falling off to the corners. */}
      <div
        className="absolute inset-0 mix-blend-soft-light"
        style={{
          background:
            'radial-gradient(ellipse 75% 85% at 18% 8%, rgba(255,207,138,0.55), rgba(255,190,120,0.22) 40%, transparent 72%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 95% at 22% 12%, rgba(255,214,160,0.10), transparent 60%)',
        }}
      />
      {/* Venetian blind stripes, slowly drifting. */}
      <div
        className="absolute -inset-[20%] mix-blend-soft-light"
        style={{
          background:
            'repeating-linear-gradient(-28deg, rgba(255,226,180,0.09) 0 34px, rgba(0,0,0,0.08) 34px 70px)',
          maskImage: 'radial-gradient(ellipse 70% 70% at 30% 30%, black, transparent 75%)',
          animation: reduce ? undefined : 'blinds-drift 40s ease-in-out infinite alternate',
        }}
      />
      {/* The hologram's light on the desk around the computer. */}
      <div
        className="absolute inset-0 mix-blend-screen"
        style={{
          background:
            'radial-gradient(ellipse 30% 30% at 75% 28%, rgba(143,227,214,0.10), transparent 70%)',
        }}
      />
      {/* Vignette. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 85% at 45% 42%, transparent 50%, rgba(10,5,2,0.55) 85%, rgba(6,3,1,0.85) 100%)',
        }}
      />
    </div>
  )
}
