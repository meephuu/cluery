import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useInvestigation } from '../investigation/investigation'
import { bounds, LAYOUT, NOTEBOOK_BLOCKED, overlaps, place, SCENE, type Box } from './layout'
import { castShadow } from './light'
import { paperStyle } from './textures'

const HOME = LAYOUT.notebook
/** How far one arrow key press moves the pad, in scene units (Shift: three times as far). */
const STEP = 20
/** How long a pad dropped somewhere taken takes to slide back, in seconds. */
const HOMING = 0.25

/** The spiral's coils, along the top edge. */
const COILS = Array.from({ length: 14 }, (_, i) => 13 + i * 13.4)
/** The page's top edge, below the coils, in the pad's units. */
const PAGE_TOP = 8
/** Height of the blank head of the page, above the first rule. */
const HEAD = 40
/** The corner turned down at the bottom right. */
const DOG_EAR = 26

/** Whether the pad, moved to (x, y), lies wholly on the scene and clear of everything else on the desk. */
function isFree(x: number, y: number): boolean {
  const b = bounds({ ...HOME, x, y })
  const onDesk =
    b.x >= 0 && b.y >= 0 && b.x + b.width <= SCENE.width && b.y + b.height <= SCENE.height
  return onDesk && !NOTEBOOK_BLOCKED.some((z) => overlaps(b, z))
}

/** Absolutely placed layer inside the pad. */
const layer = (style: CSSProperties): CSSProperties => ({ position: 'absolute', ...style })

/**
 * The hint pad: a pocket reporter's pad, lying open on the desk at the last hint read, one hint to a page.
 * Clicking it (or Enter) picks it up to read. The player can drag it to any free part of the desk (dropped
 * somewhere taken, it slides back to where it last lay free), or move it with the arrow keys.
 */
export function Notebook({
  at,
  onMove,
  onOpen,
  away = false,
}: {
  at: Box
  onMove: (box: Box) => void
  onOpen: () => void
  /** Picked up: it isn't on the desk. */
  away?: boolean
}) {
  const { bundle, hintsRead } = useInvestigation()
  const hints = bundle?.hints ?? []
  const left = hints.length - hintsRead
  const reduce = useReducedMotion()
  /** The pad's offset from its starting spot, in scene units. Set directly while dragging. */
  const x = useMotionValue(at.x - HOME.x)
  const y = useMotionValue(at.y - HOME.y)
  const [hot, setHot] = useState(false)
  const [dragging, setDragging] = useState(false)
  /** Being dragged over a taken part of the desk: dropping it there sends it back. */
  const [blocked, setBlocked] = useState(false)
  const lifted = hot || dragging

  const settle = (to: { x: number; y: number }) =>
    onMove({ ...HOME, x: HOME.x + to.x, y: HOME.y + to.y })

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.focus({ preventScroll: true })
    const scene = el.closest<HTMLElement>('[data-scene]')
    const perUnit = scene ? scene.getBoundingClientRect().width / SCENE.width : 1
    const start = { x: e.clientX, y: e.clientY }
    x.stop()
    y.stop()
    const from = { x: x.get(), y: y.get() }
    /** Where the pad last lay on free desk: it goes back there if dropped somewhere taken. */
    let lastFree = from
    let free = true
    let moved = false

    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - start.x) / perUnit
      const dy = (ev.clientY - start.y) / perUnit
      if (!moved && Math.hypot(dx, dy) * perUnit < 4) return
      if (!moved) {
        moved = true
        setDragging(true)
      }
      const next = { x: from.x + dx, y: from.y + dy }
      free = isFree(HOME.x + next.x, HOME.y + next.y)
      if (free) lastFree = next
      setBlocked(!free)
      x.set(next.x)
      y.set(next.y)
    }
    const end = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
      setDragging(false)
      setBlocked(false)
      if (!moved) {
        // Pressed and let go in place. Not left to the click: on iPads a touch here never becomes one.
        if (ev.type === 'pointerup') onOpen()
        return
      }
      if (!free) {
        void animate(x, lastFree.x, { duration: reduce ? 0 : HOMING, ease: 'easeOut' })
        void animate(y, lastFree.y, { duration: reduce ? 0 : HOMING, ease: 'easeOut' })
      }
      settle(free ? { x: x.get(), y: y.get() } : lastFree)
    }
    el.setPointerCapture(e.pointerId)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }

  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onOpen()
      return
    }
    const step = e.shiftKey ? STEP * 3 : STEP
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const by = moves[e.key]
    if (!by) return
    e.preventDefault()
    const next = { x: x.get() + by[0], y: y.get() + by[1] }
    if (!isFree(HOME.x + next.x, HOME.y + next.y)) return
    x.set(next.x)
    y.set(next.y)
    settle(next)
  }

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label={bundle ? `Hints: ${left} of ${hints.length} left` : 'Hints'}
      aria-description="Enter picks it up to read. Drag it, or use the arrow keys, to move it on the desk."
      className={`touch-none ${dragging ? 'cursor-grabbing' : 'cursor-pointer'}`}
      style={{ ...place(HOME), x, y, opacity: away ? 0 : blocked ? 0.6 : 1 }}
      onPointerDown={startDrag}
      // A click with no press behind it, as screen readers send.
      onClick={(e) => {
        if (e.detail === 0) onOpen()
      }}
      onKeyDown={onKey}
      onHoverStart={() => setHot(true)}
      onHoverEnd={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
    >
      <motion.div
        aria-hidden
        className="absolute inset-0"
        initial={false}
        animate={{
          scale: lifted && !reduce ? 1.025 : 1,
          filter: castShadow(at, { lifted, height: 0.5 }),
        }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      >
        <PadArt>
          {hintsRead > 0 && (
            <HintPage number={hintsRead} of={hints.length} text={hints[hintsRead - 1] ?? ''} />
          )}
        </PadArt>
      </motion.div>

      {/* The typed tag, as on everything else on the desk. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute z-10 whitespace-nowrap px-3 py-1 font-typewriter text-[17px] text-ink"
        style={{
          left: HOME.width - 70,
          top: HOME.height - 26,
          rotate: -(HOME.rotate ?? 0) - 3,
          background: '#ece2c9',
          boxShadow: '3px 4px 6px rgba(0,0,0,0.45)',
          clipPath: 'polygon(0 0, 100% 3%, 98% 100%, 2% 96%)',
        }}
        initial={false}
        animate={{ opacity: hot && !dragging ? 1 : 0, y: hot && !dragging ? 0 : 6 }}
        transition={{ duration: 0.18 }}
      >
        {bundle ? `Hints · ${left} left` : 'Hints'}
      </motion.span>
    </motion.div>
  )
}

/** One hint, handwritten on a page of the pad, its lines on the rules. In the pad's units. */
export function HintPage({ number, of, text }: { number?: number; of?: number; text: string }) {
  return (
    <div className="absolute inset-0" style={{ ...paperStyle(), ...RULED }}>
      {number !== undefined && (
        <h2
          className="absolute m-0 font-typewriter text-[9px] font-normal tracking-[0.06em] text-ink/60"
          style={{ left: 10, top: HEAD - 17 }}
        >
          Hint {number} of {of}
        </h2>
      )}
      <p
        className="absolute m-0 font-hand text-[16.5px] leading-[15px] text-[#1f2a4d]"
        // Lowered so the letters stand on the rules.
        style={{ left: 11, right: 9, top: HEAD + 3 }}
      >
        {text}
      </p>
    </div>
  )
}

/** The head rule in red, then the lines, 15 units apart. */
const RULED: CSSProperties = {
  backgroundImage: `linear-gradient(rgba(178,58,48,0.5), rgba(178,58,48,0.5)), repeating-linear-gradient(to bottom, transparent 0 14px, rgba(74,112,160,0.32) 14px 15px)`,
  backgroundSize: '100% 1.2px, 100% auto',
  backgroundPosition: `0 ${HEAD - 2}px, 0 ${HEAD}px`,
  backgroundRepeat: 'no-repeat',
}

/** The pad itself, in its own 200×300 units, with what is written on its top page. */
export function PadArt({ children }: { children?: ReactNode }) {
  const { width, height } = HOME
  return (
    <div className="absolute inset-0">
      {/* The kraft cover, folded back under the pad: its edge shows along the right and the bottom. */}
      <div
        style={layer({
          left: 3,
          top: PAGE_TOP + 2,
          right: -5,
          bottom: -6,
          borderRadius: 3,
          background: 'linear-gradient(160deg, #80593a, #5a3c23 70%, #4a3019)',
        })}
      />
      {/* The edges of the pages under the top one: a thick pad. */}
      <div
        style={layer({
          left: 1,
          top: PAGE_TOP + 1,
          right: -2.5,
          bottom: -3,
          borderRadius: 2,
          background: '#cfc2a4',
          boxShadow: 'inset -1px -1px 0 rgba(60,40,20,0.25)',
        })}
      />
      <div
        style={layer({
          left: 0.5,
          top: PAGE_TOP + 0.5,
          right: -1.2,
          bottom: -1.5,
          borderRadius: 2,
          background: '#ddd2b8',
        })}
      />

      {/* The top page, ruled, with what is written on it; the bottom right corner turned down. */}
      <div
        style={layer({
          left: 0,
          top: PAGE_TOP,
          width,
          height: height - PAGE_TOP,
          ...paperStyle(),
          clipPath: `polygon(0 0, 100% 0, 100% calc(100% - ${DOG_EAR}px), calc(100% - ${DOG_EAR}px) 100%, 0 100%)`,
        })}
      >
        <div style={layer({ inset: 0, ...RULED })} />
        {children}
        {/* Punched holes for the spiral: the desk shows through. */}
        {COILS.map((cx) => (
          <span
            key={cx}
            style={layer({
              left: cx - 2.6,
              top: 3,
              width: 5.2,
              height: 6.5,
              borderRadius: 3,
              background: '#1b0f07',
              boxShadow: 'inset 0 1px 1px rgba(0,0,0,0.6)',
            })}
          />
        ))}
      </div>

      {/* The turned-down corner: the back of the page folded over, its shadow falling away from the lamp
          onto the page beneath. */}
      <div
        style={layer({
          left: width - DOG_EAR,
          top: height - DOG_EAR,
          width: DOG_EAR,
          height: DOG_EAR,
          filter: 'drop-shadow(2px 2px 2px rgba(40,25,10,0.45))',
        })}
      >
        <div
          style={layer({
            inset: 0,
            clipPath: 'polygon(0 0, 100% 0, 0 100%)',
            background: 'linear-gradient(135deg, #e6dcc5, #f3ebd9 60%, #faf4e6)',
          })}
        />
      </div>

      {/* The spiral: wire coils looping over the top edge, out of the holes. */}
      <svg
        aria-hidden
        className="absolute left-0 overflow-visible"
        style={{ top: -6 }}
        width={width}
        height={22}
        viewBox={`0 0 ${width} 22`}
      >
        <defs>
          <linearGradient id="notebook-wire" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f2f3f5" />
            <stop offset="0.45" stopColor="#a7abb2" />
            <stop offset="1" stopColor="#5b5f66" />
          </linearGradient>
        </defs>
        {COILS.map((cx) => (
          <g key={cx}>
            {/* The coil's shadow on the page, away from the lamp. */}
            <path
              d={`M${cx - 1} 19 C${cx - 1} 6, ${cx + 6} 3, ${cx + 6.5} 13`}
              fill="none"
              stroke="rgba(20,10,4,0.35)"
              strokeWidth="2.6"
              strokeLinecap="round"
              transform="translate(1.6 1.8)"
            />
            <path
              d={`M${cx - 1} 19 C${cx - 1} 6, ${cx + 6} 3, ${cx + 6.5} 13`}
              fill="none"
              stroke="url(#notebook-wire)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
    </div>
  )
}
