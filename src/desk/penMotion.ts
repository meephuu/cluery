// The fountain pen's moves: uncapping it on the desk, carrying it to the case report and signing with
// it. Shared by the pen (props.tsx, ReportPen.tsx), the report's signature (CaseReport.tsx) and the
// report's filing delay (Desk.tsx), so the ink appears under the nib and the chief waits for the ink.
import type { Box } from './layout'

/** Uncapping on the desk: a nudge to loosen the cap, the pull, then the cap set down beside the pen. */
export const UNCAP = {
  /** The whole move, in seconds; the pen lifts off the desk once it is done. */
  duration: 0.5,
  /** How far the cap pulls off along the pen, in its own units (the pen is 30 by 270). */
  pull: 58,
  /** Where it is set down: beside the pen and turned a little. */
  aside: { x: 24, rotate: -9 },
}

/** Carrying the open pen over to the report, and back, in seconds. */
export const CARRY = { over: 0.6, back: 0.4 }

/** Where the open pen rests on the case report, in scene units: along the right edge, nib at the answer line. */
export const PEN_ON_REPORT: Box = { x: 764, y: 462, width: 30, height: 270, rotate: -32 }

/** The nib's tip in the pen's own units: the pen is drawn nib up, its cap end. */
export const NIB = { x: 15, y: 24 }

/** Signing, in seconds: over to the signature line, writing, then back to rest. */
export const SIGN = { approach: 0.3, write: 1, back: 0.35 }

/** The whole signing move, in ms: the chief only sees the report once the ink is down. */
export const SIGN_MS = Math.round((SIGN.approach + SIGN.write + SIGN.back) * 1000)

/**
 * Where the nib travels while signing, in scene units: along the signature line from left to right,
 * up and down through the letters, ending on the flourish under them.
 */
export const SIGNATURE_PATH: { x: number; y: number }[] = [
  { x: 258, y: 598 },
  { x: 270, y: 578 },
  { x: 282, y: 600 },
  { x: 296, y: 582 },
  { x: 310, y: 600 },
  { x: 322, y: 576 },
  { x: 336, y: 598 },
  { x: 350, y: 580 },
  { x: 364, y: 600 },
  { x: 378, y: 584 },
  { x: 390, y: 604 },
  { x: 404, y: 610 },
]
