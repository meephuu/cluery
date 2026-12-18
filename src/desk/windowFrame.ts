// Where an app window sits on the computer's desktop and how big it is, and the arithmetic of moving
// and resizing it. All in desktop units (the desktop may be drawn scaled).
import type { AppId } from './desktopState'

export interface Size {
  width: number
  height: number
}

export interface Frame extends Size {
  x: number
  y: number
}

/** Which sides of a window a resize handle pulls. */
export interface Edges {
  left?: boolean
  right?: boolean
  top?: boolean
  bottom?: boolean
}

/** The taskbar along the bottom of the desktop: windows stay above it. */
export const TASKBAR_HEIGHT = 44
/** How much of a window must stay on the screen when it is dragged off an edge. */
export const KEEP_ON_SCREEN = 120

/** Each app opens with the room it needs... */
export const WINDOW_SIZE: Record<AppId, Size> = {
  records: { width: 860, height: 560 },
  query: { width: 860, height: 600 },
  schema: { width: 860, height: 660 },
}

/** ...and can't be shrunk past what it needs to stay usable. */
export const WINDOW_MIN: Record<AppId, Size> = {
  // The organisation directory (268) and enough of the detail beside it.
  records: { width: 620, height: 380 },
  // Two toolbars, the editor and a few rows of results.
  query: { width: 560, height: 440 },
  // The table list (236) and enough of the columns beside it.
  schema: { width: 580, height: 400 },
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))

/** The window dragged by (dx, dy), kept reachable: its title bar on the screen, above the taskbar. */
export function moveFrame(from: Frame, dx: number, dy: number, area: Size): Frame {
  return {
    ...from,
    x: clamp(from.x + dx, -from.width + KEEP_ON_SCREEN, area.width - KEEP_ON_SCREEN),
    y: clamp(from.y + dy, 0, area.height - TASKBAR_HEIGHT - 36),
  }
}

/**
 * The window with the given edges pulled by (dx, dy). The opposite edges stay put; it never shrinks
 * below `min` nor grows past the screen (above the taskbar).
 */
export function resizeFrame(
  from: Frame,
  edges: Edges,
  dx: number,
  dy: number,
  min: Size,
  area: Size,
): Frame {
  const bottomLimit = area.height - TASKBAR_HEIGHT
  let { x, y, width, height } = from
  if (edges.right) width = clamp(from.width + dx, min.width, area.width - from.x)
  if (edges.left) {
    const right = from.x + from.width
    x = clamp(from.x + dx, Math.min(from.x, 0), right - min.width)
    width = right - x
  }
  if (edges.bottom) height = clamp(from.height + dy, min.height, bottomLimit - from.y)
  if (edges.top) {
    const bottom = from.y + from.height
    y = clamp(from.y + dy, 0, bottom - min.height)
    height = bottom - y
  }
  return { x, y, width, height }
}

/**
 * Dragging a maximized window by its title bar restores it under the pointer, as a real desktop does:
 * the pointer keeps its place along the title bar, in proportion. `pointer` is where it is now.
 */
export function restoreUnder(
  restored: Frame,
  pointer: { x: number; y: number },
  area: Size,
  titleHeight: number,
): Frame {
  const along = area.width > 0 ? pointer.x / area.width : 0.5
  return {
    ...restored,
    x: pointer.x - along * restored.width,
    y: Math.max(0, pointer.y - titleHeight / 2),
  }
}
