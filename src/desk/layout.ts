// Where everything sits on the desk, in scene units. The scene is a fixed 1600×900 stage that the
// Stage component scales to fit the window, so these numbers never change with screen size.

export const SCENE = { width: 1600, height: 900 } as const

export interface Box {
  x: number
  y: number
  width: number
  height: number
  /** Degrees. */
  rotate?: number
}

export const LAYOUT = {
  storyFolder: { x: 40, y: 120, width: 470, height: 680, rotate: -5 },
  dailyFolder: { x: 250, y: 80, width: 520, height: 730, rotate: 1.5 },
  /** The keyboard base of the computer. */
  computerBase: { x: 910, y: 352, width: 580, height: 178 },
  /** The hologram floating above the base. */
  hologram: { x: 880, y: 44, width: 640, height: 280 },
  pen: { x: 940, y: 600, width: 30, height: 270, rotate: 24 },
  mug: { x: 1040, y: 650, width: 220, height: 190 },
  newspaper: { x: 1200, y: 590, width: 430, height: 330, rotate: -6 },
  ashtray: { x: 795, y: 560, width: 140, height: 140 },
} satisfies Record<string, Box>

/** The box the whole computer occupies: hologram plus base. */
export const COMPUTER_BOX: Box = {
  x: LAYOUT.hologram.x,
  y: LAYOUT.hologram.y,
  width: LAYOUT.hologram.width,
  height: LAYOUT.computerBase.y + LAYOUT.computerBase.height - LAYOUT.hologram.y,
}

/**
 * The desk is seen from about 80° rather than straight down: the desk plane leans away from the viewer,
 * so its far edge is narrower than its near edge. Perspective and origin are in scene units / fractions.
 */
export const TILT = { rotateX: 10, perspective: 1100, originY: 0.62 } as const

/** Where the open case folder lies: centred, the right half of an open book. */
export const OPEN_FOLDER = { x: 800, y: 50, width: 600, height: 800 } as const

/**
 * The camera transform that brings a box to the middle of the scene, filling `fill` of it.
 * Motion applies translate, then scale, around the scene's centre.
 */
export function cameraOn(box: Box, fill = 0.92): { x: number; y: number; scale: number } {
  const scale = Math.min(SCENE.width / box.width, SCENE.height / box.height) * fill
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  return {
    scale,
    x: (SCENE.width / 2 - cx) * scale,
    y: (SCENE.height / 2 - cy) * scale,
  }
}

export const CAMERA_HOME = { x: 0, y: 0, scale: 1 }

/** CSS for absolutely placing a box on the stage. */
export function place(box: Box): React.CSSProperties {
  return {
    position: 'absolute',
    left: box.x,
    top: box.y,
    width: box.width,
    height: box.height,
    rotate: box.rotate ? `${box.rotate}deg` : undefined,
  }
}
