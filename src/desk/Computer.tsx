import { motion, type Transition } from 'motion/react'
import type { CurrentCase } from '../case/load'
import { Desktop, SCREEN_BACKGROUND } from './Desktop'
import type { DesktopState } from './desktopState'
import { DeskObject } from './DeskObject'
import {
  COMPUTER_BOX,
  COMPUTER_SLOT,
  HOLOGRAM_PANEL,
  HOLOGRAM_SQUASH,
  LAYOUT,
  type Box,
} from './layout'

const COMPUTER_URL = `${import.meta.env.BASE_URL}art/desk/computer.webp`

/** The desk hologram is the full desktop, scaled down to fit the panel. */

/** Switching on: the hologram rises out of the slot, then its light flickers and steadies (under a second). */
const POWER_UP: Transition = {
  scaleY: { duration: 0.5, ease: [0.2, 0.8, 0.2, 1] },
  opacity: { duration: 0.75, times: [0, 0.25, 0.4, 0.6, 0.75, 1], ease: 'linear' },
}

/**
 * The agent's computer: a dark terminal with a mechanical keyboard (the art in public/art/desk), and a
 * hologram screen rising out of the projector slot across its top, leaning back so its desktop looks
 * short and wide from above. When the camera dives in, the hologram straightens up to face it.
 * It starts switched off (`on`): no hologram, the slot barely lit. Switched on (`rising`), the hologram
 * rises out of the slot and flickers into full light on the desk before the camera dives in.
 */
export function Computer({
  current,
  desktop,
  onOpen,
  on = true,
  rising = false,
  straight = false,
  transition,
  screen,
}: {
  current: CurrentCase
  /** What is open on the computer, so the desk hologram shows the same desktop. */
  desktop: DesktopState
  onOpen: () => void
  /** Switched on: the hologram is up. Off, it is folded down into the slot. */
  on?: boolean
  /** Being switched on right now: the hologram rises and flickers up instead of following the camera. */
  rising?: boolean
  /** Straighten the hologram up to face the viewer (the camera is diving in). */
  straight?: boolean
  /** How long the straightening takes: the camera's dive. */
  transition?: Transition
  /**
   * The full-screen desktop's size, in scene units (the window's shape). The hologram lays its desktop
   * out at the same size, fitted inside the panel, so the dive lands exactly on the full screen.
   */
  screen: { width: number; height: number }
}) {
  /** The desktop, laid out at the full screen's size, fitted inside the panel. */
  const holoScale = Math.min(
    HOLOGRAM_PANEL.width / screen.width,
    HOLOGRAM_PANEL.height / screen.height,
  )
  const local = (b: Box): React.CSSProperties => ({
    position: 'absolute',
    left: b.x - COMPUTER_BOX.x,
    top: b.y - COMPUTER_BOX.y,
    width: b.width,
    height: b.height,
  })

  return (
    <DeskObject
      box={COMPUTER_BOX}
      label="Use the computer"
      tag="Computer"
      tagAt={{ x: COMPUTER_BOX.width - 70, y: COMPUTER_BOX.height - 18 }}
      onActivate={onOpen}
      height={1.4}
    >
      <img
        src={COMPUTER_URL}
        alt=""
        draggable={false}
        className="pointer-events-none select-none"
        style={local(LAYOUT.computer)}
      />
      {/* The emitter glowing in the slot. */}
      <div
        aria-hidden
        className="rounded-full"
        style={{
          ...local(COMPUTER_SLOT),
          background:
            'linear-gradient(90deg, rgba(240,244,248,0.1), #e4e9ee 12%, #ffffff 50%, #e4e9ee 88%, rgba(240,244,248,0.1))',
          boxShadow: on
            ? '0 0 10px rgba(240,244,248,0.7), 0 0 26px rgba(240,244,248,0.35)'
            : 'none',
          opacity: on ? 1 : 0.3,
          transition: 'opacity 0.3s, box-shadow 0.3s',
        }}
      />
      <motion.div
        style={{
          ...local(HOLOGRAM_PANEL),
          originX: 0.5,
          originY: 1,
          visibility: on ? 'visible' : 'hidden',
        }}
        initial={false}
        // Leaning back without perspective is a squash of its height: a plain 2D scale, which also
        // keeps it sharper than a 3D turn. Switched off, it is folded flat into the slot.
        animate={{
          scaleY: !on ? 0 : straight ? 1 : HOLOGRAM_SQUASH,
          // Powering up, the light catches, dips and steadies.
          opacity: !on ? 0 : rising ? [0, 0.9, 0.35, 1, 0.7, 1] : 1,
        }}
        transition={rising ? POWER_UP : transition}
      >
        {/* The screen glass: see-through on the desk, turning solid as the camera dives in. */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 80% at 50% 44%, rgba(21,23,26,0.42) 0%, rgba(11,12,14,0.36) 55%, rgba(6,7,8,0.48) 100%)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: SCREEN_BACKGROUND,
            opacity: straight ? 1 : 0,
            transition: 'opacity 0.8s cubic-bezier(0.5, 0, 0.2, 1)',
          }}
        />
        <div
          aria-hidden
          className="absolute origin-top-left"
          style={{
            left: (HOLOGRAM_PANEL.width - screen.width * holoScale) / 2,
            top: (HOLOGRAM_PANEL.height - screen.height * holoScale) / 2,
            width: screen.width,
            height: screen.height,
            scale: holoScale,
          }}
        >
          <Desktop current={current} state={desktop} live={false} solid={straight} />
        </div>
        {/* The panel's edge catches the light; it fades as the panel fills the view. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 0 2px rgba(243,245,247,0.3)',
            opacity: straight ? 0 : 1,
            transition: 'opacity 0.8s',
          }}
        />
        {/* Where the panel leaves the slot it is brightest. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%]"
          style={{
            background: 'linear-gradient(to top, rgba(240,244,248,0.2), rgba(240,244,248,0))',
            // Gone by the time the camera arrives, so the screen meets the full-screen desktop exactly.
            opacity: straight ? 0 : 1,
            transition: 'opacity 0.8s',
          }}
        />
      </motion.div>
    </DeskObject>
  )
}
