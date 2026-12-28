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
  /** The case folders are drawn at FOLDER_ART size and scaled up to these boxes (see folders.tsx). */
  storyFolder: { x: 5, y: 125, width: 517, height: 748, rotate: -5 },
  weeklyFolder: { x: 200, y: 50, width: 572, height: 803, rotate: 1.5 },
  /** The computer itself (public/art/desk/computer.webp); its hologram rises from the slot. */
  computer: { x: 840, y: 144, width: 620, height: 404 },
  /** The pen and mug lie on the newspaper. */
  pen: { x: 1265, y: 625, width: 30, height: 270, rotate: 12 },
  mug: { x: 1320, y: 550, width: 220, height: 190 },
  newspaper: { x: 1200, y: 660, width: 430, height: 330, rotate: -6 },
  /** Right of the computer. */
  ashtray: { x: 1466, y: 380, width: 128, height: 128 },
  /** The case archive: a box of files in the top left corner, above the case folders, half past the scene's edge. */
  archive: { x: -105, y: -238, width: 355, height: 443 },
  /** The chief's welcome memo (how to play), above the ashtray: the shape of a held sheet. */
  welcome: { x: 1470, y: 204, width: 104, height: 133.5, rotate: 4 },
  /** A pocket reporter's pad, lying open under the computer. The player can move it about. */
  notebook: { x: 905, y: 578, width: 200, height: 300, rotate: -7 },
} satisfies Record<string, Box>

/** How far the archive box is pushed back once the case file is open, clear of its open cover. */
export const ARCHIVE_PUSHED = -150

/**
 * An A4 document (the briefing, a warrant, the case report, the chief's memo) is the size of the case
 * briefing. In the open case folder, in the folder's own units:
 */
export const SHEET = { width: 498, height: 640 } as const
/**
 * The same sheet held up in front of the desk (the report, the memo) or over the computer screen (a
 * warrant just granted), in scene units. The open folder is drawn about 1.06 times its size and the
 * tilted desk brings it about 5% nearer, so this is how big the briefing looks on screen.
 */
export const SHEET_HELD = { width: 556, height: 714 } as const

/** The size the case folders are drawn at; on the desk they are scaled up to their LAYOUT boxes. */
export const FOLDER_ART = {
  story: { width: 470, height: 680 },
  weekly: { width: 520, height: 730 },
} as const

/**
 * Where the projector slot sits in the computer art, as fractions of the art (1922×1252).
 */
export const COMPUTER_ART = {
  slot: { left: 0.0484, right: 0.9547, top: 0.266, bottom: 0.279 },
} as const

/** The slot's box on the desk: the hologram rises from it and its emitter glows inside it. */
export const COMPUTER_SLOT: Box = {
  x: LAYOUT.computer.x + LAYOUT.computer.width * COMPUTER_ART.slot.left,
  y: LAYOUT.computer.y + LAYOUT.computer.height * COMPUTER_ART.slot.top,
  width: LAYOUT.computer.width * (COMPUTER_ART.slot.right - COMPUTER_ART.slot.left),
  height: LAYOUT.computer.height * (COMPUTER_ART.slot.bottom - COMPUTER_ART.slot.top),
}

/** The computer's desktop is designed at the scene's own 16:9; full screen fills the window with it. */
export const DESKTOP_ART = { width: 1600, height: 900 } as const

/**
 * The hologram leans back from the slot, away from the viewer, so from above its desktop looks short
 * and wide. Degrees. Drawn without perspective: the far edge stays as wide as the near one.
 */
export const HOLOGRAM_TILT = { rotateX: 52.5 } as const

/** How much the lean squashes the hologram's height, seen from straight above. */
export const HOLOGRAM_SQUASH = Math.cos((HOLOGRAM_TILT.rotateX * Math.PI) / 180)

const SLOT_MID = COMPUTER_SLOT.y + COMPUTER_SLOT.height / 2

/** The hologram panel standing straight up out of the slot, before it leans back: 16:9, as wide as it. */
export const HOLOGRAM_PANEL: Box = {
  x: COMPUTER_SLOT.x,
  y: SLOT_MID - (COMPUTER_SLOT.width * DESKTOP_ART.height) / DESKTOP_ART.width,
  width: COMPUTER_SLOT.width,
  height: (COMPUTER_SLOT.width * DESKTOP_ART.height) / DESKTOP_ART.width,
}

/** How tall the leaning panel looks from above. */
const leanedHeight = HOLOGRAM_PANEL.height * HOLOGRAM_SQUASH

/** What the leaning hologram covers on the desk, seen from above. */
export const HOLOGRAM: Box = {
  x: HOLOGRAM_PANEL.x,
  y: SLOT_MID - leanedHeight,
  width: HOLOGRAM_PANEL.width,
  height: leanedHeight,
}

/** The box the whole computer occupies: the computer plus the hologram rising above it. */
export const COMPUTER_BOX: Box = {
  x: LAYOUT.computer.x,
  y: Math.min(HOLOGRAM.y, LAYOUT.computer.y),
  width: LAYOUT.computer.width,
  height: LAYOUT.computer.y + LAYOUT.computer.height - Math.min(HOLOGRAM.y, LAYOUT.computer.y),
}

/** The axis-aligned box a turned box covers. */
export function bounds(box: Box): Box {
  const a = ((box.rotate ?? 0) * Math.PI) / 180
  const width = Math.abs(box.width * Math.cos(a)) + Math.abs(box.height * Math.sin(a))
  const height = Math.abs(box.width * Math.sin(a)) + Math.abs(box.height * Math.cos(a))
  return {
    x: box.x + box.width / 2 - width / 2,
    y: box.y + box.height / 2 - height / 2,
    width,
    height,
  }
}

/** Whether two boxes overlap (touching edges don't count). */
export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/**
 * The parts of the desk that are taken: case papers can't be put down on them. Everything else (the
 * folders, the left side, below the computer, left of the pen and mug) is free.
 */
export const OCCUPIED: Box[] = [
  COMPUTER_BOX,
  LAYOUT.ashtray,
  bounds(LAYOUT.welcome),
  bounds(LAYOUT.newspaper),
  bounds(LAYOUT.pen),
  LAYOUT.mug,
]

/**
 * Where the notebook may not lie: the occupied desk, and the case folders (the open case file lies above
 * the desk, so a notebook pushed under it would vanish).
 */
export const NOTEBOOK_BLOCKED: Box[] = [
  ...OCCUPIED,
  LAYOUT.archive,
  bounds(LAYOUT.storyFolder),
  bounds(LAYOUT.weeklyFolder),
]

/**
 * The desk is seen from 87° rather than straight down: the desk plane leans away from the viewer,
 * so its far edge is narrower than its near edge. Perspective and origin are in scene units / fractions.
 */
export const TILT = { rotateX: 3, perspective: 1100, originY: 0.62 } as const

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

/**
 * The camera transform that brings a box to the middle and grows it to cover `view` (the part of the
 * scene the window shows, in scene units), cropping it on one side if the shapes differ.
 */
export function cameraCover(
  box: Box,
  view: { width: number; height: number },
): { x: number; y: number; scale: number } {
  const scale = Math.max(view.width / box.width, view.height / box.height)
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  return {
    scale,
    x: (SCENE.width / 2 - cx) * scale,
    y: (SCENE.height / 2 - cy) * scale,
  }
}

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

type Camera = { x: number; y: number; scale: number }

/**
 * The camera transform that brings a box to the middle and fits all of it in `view` (the part of the
 * scene the window shows, in scene units), filling `fill` of the limiting side.
 */
export function cameraFit(box: Box, view: { width: number; height: number }, fill = 0.94): Camera {
  const scale = Math.min(view.width / box.width, view.height / box.height) * fill
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  return {
    scale,
    x: (SCENE.width / 2 - cx) * scale,
    y: (SCENE.height / 2 - cy) * scale,
  }
}

/** What a camera shows of the scene, in scene units, for a window showing `view` at the home camera. */
export function cameraSees(camera: Camera, view: { width: number; height: number }): Box {
  const width = view.width / camera.scale
  const height = view.height / camera.scale
  return {
    x: SCENE.width / 2 - camera.x / camera.scale - width / 2,
    y: SCENE.height / 2 - camera.y / camera.scale - height / 2,
    width,
    height,
  }
}

/** How much the open weekly folder is scaled up from its art to lie over `from`, its box on the desk. */
export function folderScaleOver(from: Box): number {
  const turn = ((LAYOUT.weeklyFolder.rotate ?? 0) * Math.PI) / 180
  return (
    from.width /
    (FOLDER_ART.weekly.width * Math.cos(Math.abs(turn)) +
      FOLDER_ART.weekly.height * Math.sin(Math.abs(turn)))
  )
}

/**
 * The whole open folder in scene units: its back where the folder lay, the open cover to its left, and a
 * margin for the papers poking out. The camera frames this to read the file up close.
 */
export function openFolderBounds(from: Box): Box {
  const scale = folderScaleOver(from)
  const width = FOLDER_ART.weekly.width * scale
  const height = FOLDER_ART.weekly.height * scale
  const margin = 30 * scale
  return {
    x: from.x + from.width / 2 - width * 1.5 - margin,
    y: from.y + from.height / 2 - height / 2 - margin,
    width: width * 2 + margin * 2,
    height: height + margin * 2,
  }
}
