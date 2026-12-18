import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { caseLabel, type CurrentCase } from '../case/load'
import { useInvestigation } from '../investigation/investigation'
import { BbiSeal } from './BbiSeal'
import { QueryTerminal } from './QueryTerminal'
import { RecordsRequest } from './RecordsRequest'
import { SchemaViewer } from './SchemaViewer'
import { WarrantGranted } from './Warrant'
import { frontWindow, type AppId, type AppWindow, type DesktopState } from './desktopState'
import {
  moveFrame,
  resizeFrame,
  restoreUnder,
  TASKBAR_HEIGHT,
  WINDOW_MIN,
  type Edges,
  type Frame,
} from './windowFrame'

/**
 * The agent's computer: a bureau desktop. Near-black screen, the BBI seal in the middle, the three
 * bureau apps as icons top left, a taskbar along the bottom, and app windows with square title bars.
 * It fills whatever box it is given: the whole window up close, and the same size fitted inside the
 * hologram panel on the desk, where
 * the hologram shows the same desktop scaled down.
 */

interface App {
  id: AppId
  name: string
  /** Its accent: a small notch on the icon and the window's title bar. */
  accent: string
  Glyph: (props: { size: number }) => ReactNode
}

const APPS: App[] = [
  {
    id: 'records',
    name: 'Records Request',
    accent: '#f2c27b',
    Glyph: RecordsGlyph,
  },
  {
    id: 'query',
    name: 'Query Terminal',
    accent: '#f3f5f7',
    Glyph: QueryGlyph,
  },
  {
    id: 'schema',
    name: 'Schema Viewer',
    accent: '#b4a8f5',
    Glyph: SchemaGlyph,
  },
]

const appById = (id: AppId) => APPS.find((a) => a.id === id)!

/** The screen itself: near-black, a touch lighter behind the seal. */
export const SCREEN_BACKGROUND =
  'radial-gradient(ellipse 70% 80% at 50% 44%, #15171a 0%, #0b0c0e 55%, #060708 100%)'

export function Desktop({
  current,
  state,
  live = true,
  solid = false,
}: {
  current: CurrentCase
  state: DesktopState
  /** Up close the desktop works; on the desk it is only a picture (it sits inside the computer button). */
  live?: boolean
  /** On the desk the hologram is see-through; it turns solid as the camera dives in. */
  solid?: boolean
}) {
  const reduce = useReducedMotion()
  const iconRefs = useRef<Partial<Record<AppId, HTMLButtonElement | null>>>({})
  const { selected, setSelected, windows, open, close } = state
  const front = frontWindow(windows)
  /** Tucks a window into the taskbar. The keyboard goes to the next window up, else to its icon. */
  const minimize = (id: AppId) => {
    state.minimize(id)
    iconRefs.current[id]?.focus()
  }
  const { checkpoints } = useInvestigation()
  const shownWarrant =
    current.status === 'ready'
      ? current.bundle.objectives.find((o) => o.id === state.warrantShown)
      : undefined

  // Coming up to the screen puts the keyboard on the desktop.
  useEffect(() => {
    if (!live) return
    const first = selected ?? APPS[0].id
    setSelected(first)
    iconRefs.current[first]?.focus({ preventScroll: true })
    // Only on arrival, not on every change of selection.
  }, [live]) // oxlint-disable-line react-hooks/exhaustive-deps

  const onIconKey = (index: number, e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step) {
      e.preventDefault()
      const next = APPS[(index + step + APPS.length) % APPS.length].id
      setSelected(next)
      iconRefs.current[next]?.focus()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      open(APPS[index].id)
    }
  }

  return (
    <div
      className="absolute inset-0 overflow-hidden font-ui text-[#f3f5f7] select-none [&_::selection]:bg-white/25"
      style={{
        // On the desk the hologram panel draws the screen behind the desktop (see Computer).
        background: live ? SCREEN_BACKGROUND : undefined,
        animation: reduce ? undefined : 'holo-flicker 7s steps(1) infinite',
      }}
      onPointerDown={(e) => {
        // Clicking empty desktop clears the selection, as on any desktop.
        if (live && e.target === e.currentTarget) setSelected(null)
      }}
      onKeyDown={(e) => {
        // Esc closes the front window before it puts the computer down, unless something in the
        // window used it (the editor closing its suggestions).
        if (e.defaultPrevented) {
          if (e.key === 'Escape') e.stopPropagation()
          return
        }
        if (live && e.key === 'Escape' && front) {
          e.stopPropagation()
          close(front.id)
          iconRefs.current[front.id]?.focus()
        }
      }}
    >
      {/* Scanlines: the screen is light, not paper. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.028) 0 1px, transparent 1px 4px)',
        }}
      />

      {/* The wallpaper: the bureau seal. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center gap-5"
        style={{ bottom: TASKBAR_HEIGHT }}
      >
        <BbiSeal size={188} className="text-[#f3f5f7]/80" />
        <p className="text-[12px] font-medium tracking-[0.42em] text-[#f3f5f7]/45 uppercase">
          Ashbury Office · Secure terminal
        </p>
      </div>

      {/* App icons, top left. */}
      <nav aria-label="Apps" className="absolute top-6 left-6 flex flex-col gap-3">
        {APPS.map((app, i) => (
          <DesktopIcon
            key={app.id}
            app={app}
            live={live}
            selected={selected === app.id}
            ref={(el) => {
              iconRefs.current[app.id] = el
            }}
            onSelect={() => setSelected(app.id)}
            onOpen={() => open(app.id)}
            onKeyDown={(e) => onIconKey(i, e)}
          />
        ))}
      </nav>

      {/* Windows, back to front. */}
      <AnimatePresence>
        {windows.map((w) => (
          <Window
            key={w.id}
            app={appById(w.id)}
            at={w}
            front={w.id === front?.id}
            live={live}
            state={state}
            onMinimize={() => minimize(w.id)}
          />
        ))}
      </AnimatePresence>

      <Taskbar
        current={current}
        state={state}
        live={live}
        solid={live || solid}
        onMinimize={minimize}
      />

      {/* A warrant just granted, over everything until it's filed with the case. */}
      <AnimatePresence>
        {live && shownWarrant && current.status === 'ready' && (
          <WarrantGranted
            key={shownWarrant.id}
            bundle={current.bundle}
            objective={shownWarrant}
            checkpoint={checkpoints[shownWarrant.id]}
            onFile={() => state.setWarrantShown(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function DesktopIcon({
  app,
  live,
  selected,
  ref,
  onSelect,
  onOpen,
  onKeyDown,
}: {
  app: App
  live: boolean
  selected: boolean
  ref: React.Ref<HTMLButtonElement>
  onSelect: () => void
  onOpen: () => void
  onKeyDown: (e: React.KeyboardEvent) => void
}) {
  const body = (
    <>
      <span
        className={`relative flex h-[64px] w-[64px] items-center justify-center rounded-[2px] border transition-colors duration-150 ${
          selected
            ? 'border-[#f3f5f7]/70 bg-[#f3f5f7]/[0.09]'
            : 'border-[#f3f5f7]/[0.14] bg-[#121417] group-hover:border-[#f3f5f7]/35 group-hover:bg-[#181a1e]'
        }`}
      >
        <span
          aria-hidden
          className="absolute top-[5px] left-[5px] h-[5px] w-[5px]"
          style={{ background: app.accent }}
        />
        <app.Glyph size={30} />
      </span>
      <span
        className={`max-w-[104px] rounded-[1px] px-1.5 py-[1px] text-center text-[12.5px] leading-[1.3] font-medium ${
          selected ? 'bg-[#f3f5f7] text-[#0b0c0e]' : 'text-[#f3f5f7]/90'
        }`}
      >
        {app.name}
      </span>
    </>
  )
  const className =
    'group flex w-[104px] flex-col items-center gap-1.5 border-0 bg-transparent p-1 text-inherit'
  if (!live) return <div className={className}>{body}</div>
  return (
    <button
      ref={ref}
      type="button"
      className={`${className} cursor-default rounded-[2px] outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#f3f5f7]/80`}
      aria-label={`${app.name}. Enter or double-click to open.`}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onFocus={onSelect}
      onKeyDown={onKeyDown}
    >
      {body}
    </button>
  )
}

const TITLE_HEIGHT = 34

/**
 * The resize handles round a window: four edges and four corners, mostly just outside its border (so
 * they leave the scrollbars inside alone), and generous, as the desktop is often drawn scaled down.
 */
const EDGE = { out: -8, thick: 12 }
const CORNER = { out: -9, size: 24 }
const HANDLES: { edges: Edges; cursor: string; style: React.CSSProperties }[] = [
  {
    edges: { top: true },
    cursor: 'ns-resize',
    style: { top: EDGE.out, left: 14, right: 14, height: EDGE.thick },
  },
  {
    edges: { bottom: true },
    cursor: 'ns-resize',
    style: { bottom: EDGE.out, left: 14, right: 14, height: EDGE.thick },
  },
  {
    edges: { left: true },
    cursor: 'ew-resize',
    style: { left: EDGE.out, top: 14, bottom: 14, width: EDGE.thick },
  },
  {
    edges: { right: true },
    cursor: 'ew-resize',
    style: { right: EDGE.out, top: 14, bottom: 14, width: EDGE.thick },
  },
  {
    edges: { top: true, left: true },
    cursor: 'nwse-resize',
    style: { top: CORNER.out, left: CORNER.out, width: CORNER.size, height: CORNER.size },
  },
  {
    edges: { top: true, right: true },
    cursor: 'nesw-resize',
    style: { top: CORNER.out, right: CORNER.out, width: CORNER.size, height: CORNER.size },
  },
  {
    edges: { bottom: true, left: true },
    cursor: 'nesw-resize',
    style: { bottom: CORNER.out, left: CORNER.out, width: CORNER.size, height: CORNER.size },
  },
  {
    edges: { bottom: true, right: true },
    cursor: 'nwse-resize',
    style: { bottom: CORNER.out, right: CORNER.out, width: CORNER.size, height: CORNER.size },
  },
]

const edgeKey = (e: Edges) =>
  `${e.top ? 't' : ''}${e.bottom ? 'b' : ''}${e.left ? 'l' : ''}${e.right ? 'r' : ''}`

function Window({
  app,
  at,
  front,
  live,
  state,
  onMinimize,
}: {
  app: App
  at: AppWindow
  front: boolean
  live: boolean
  state: DesktopState
  onMinimize: () => void
}) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const { close, focus, place } = state
  const frame: Frame = { x: at.x, y: at.y, width: at.width, height: at.height }

  useEffect(() => {
    // Coming to the front takes the keyboard, unless the click that brought it there already put it
    // somewhere inside (the editor).
    if (live && front && !root.current?.contains(document.activeElement)) {
      root.current?.focus({ preventScroll: true })
    }
  }, [live, front])

  /** The desktop's size, where it is on screen and its scale (screen pixels per desktop unit). */
  const measure = () => {
    const desk = root.current?.parentElement
    const box = desk?.getBoundingClientRect()
    return {
      k: desk && box ? box.width / desk.offsetWidth : 1,
      origin: { x: box?.left ?? 0, y: box?.top ?? 0 },
      area: { width: desk?.offsetWidth ?? 1600, height: desk?.offsetHeight ?? 900 },
    }
  }

  /** Follows the pointer, in desktop units, from a pointerdown until it is let go. */
  const track = (
    e: React.PointerEvent,
    onMove: (dx: number, dy: number, ev: PointerEvent) => void,
  ) => {
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const { k } = measure()
    const from = { x: e.clientX, y: e.clientY }
    const move = (ev: PointerEvent) =>
      onMove((ev.clientX - from.x) / k, (ev.clientY - from.y) / k, ev)
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  /** Drag by the title bar, kept on the screen above the taskbar. A maximized window comes loose. */
  const startDrag = (e: React.PointerEvent) => {
    if (!live || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    focus(app.id)
    const { k, origin, area } = measure()
    let start: Frame | null = at.maximized ? null : frame
    track(e, (dx, dy, ev) => {
      if (!start) {
        // Only a real drag restores it, so a double click on the title bar still works.
        if (Math.hypot(dx, dy) < 6) return
        const pointer = { x: (ev.clientX - origin.x) / k, y: (ev.clientY - origin.y) / k }
        const restored = restoreUnder(frame, pointer, area, TITLE_HEIGHT)
        // Where it would have started for the pointer to have brought it here.
        start = { ...restored, x: restored.x - dx, y: restored.y - dy }
      }
      place(app.id, { ...moveFrame(start, dx, dy, area), maximized: false })
    })
  }

  const startResize = (edges: Edges) => (e: React.PointerEvent) => {
    if (!live || e.button !== 0) return
    e.stopPropagation()
    focus(app.id)
    const { area } = measure()
    const start = frame
    track(e, (dx, dy) => place(app.id, resizeFrame(start, edges, dx, dy, WINDOW_MIN[app.id], area)))
  }

  const toggleMaximized = () => place(app.id, { maximized: !at.maximized })
  const control =
    'flex w-[44px] cursor-default items-center justify-center border-0 bg-transparent text-[#f3f5f7]/70 outline-none'

  return (
    <motion.div
      ref={root}
      role={live ? 'dialog' : undefined}
      aria-label={live ? app.name : undefined}
      tabIndex={live ? -1 : undefined}
      className="absolute outline-none"
      style={
        at.maximized
          ? { left: 0, top: 0, width: '100%', height: `calc(100% - ${TASKBAR_HEIGHT}px)` }
          : {
              left: at.x,
              top: at.y,
              width: at.width,
              height: at.height,
              // If the screen gets smaller than the window, the window gives way.
              maxWidth: '100%',
              maxHeight: `calc(100% - ${TASKBAR_HEIGHT}px)`,
            }
      }
      // Minimized, it stays open (the app keeps its state) but drops into the taskbar, out of reach.
      inert={at.minimized}
      aria-hidden={at.minimized || undefined}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
      animate={
        at.minimized
          ? reduce
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.9, y: 56 }
          : { opacity: 1, scale: 1, y: 0 }
      }
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{ duration: at.minimized ? 0.2 : 0.16, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={() => live && focus(app.id)}
    >
      <div
        className={`absolute inset-0 flex flex-col overflow-hidden ${at.maximized ? '' : 'rounded-[2px]'}`}
        style={{
          background: '#0d0e10',
          border: at.maximized ? 'none' : `1px solid rgba(243,245,247,${front ? 0.32 : 0.16})`,
          boxShadow: at.maximized
            ? 'none'
            : front
              ? '0 22px 48px rgba(0,0,0,0.6), 0 4px 10px rgba(0,0,0,0.4)'
              : '0 10px 24px rgba(0,0,0,0.45)',
        }}
      >
        {/* Title bar: drag it to move the window, double-click it to maximize or restore. */}
        <div
          className={`flex shrink-0 items-center gap-2.5 border-b pl-3 ${
            front ? 'border-[#f3f5f7]/20 bg-[#1a1c20]' : 'border-[#f3f5f7]/10 bg-[#131417]'
          }`}
          style={{ height: TITLE_HEIGHT }}
          onPointerDown={startDrag}
          onDoubleClick={(e) => {
            if (live && !(e.target as HTMLElement).closest('button')) toggleMaximized()
          }}
        >
          <span
            aria-hidden
            className="h-[9px] w-[9px] shrink-0"
            style={{ background: app.accent }}
          />
          <app.Glyph size={16} />
          <span
            className={`truncate text-[12.5px] font-medium ${front ? 'text-[#f3f5f7]' : 'text-[#f3f5f7]/55'}`}
          >
            {app.name}
          </span>
          <span className="ml-auto flex shrink-0">
            {live ? (
              <>
                <button
                  type="button"
                  aria-label={`Minimize ${app.name}`}
                  className={`${control} hover:bg-[#f3f5f7]/12 hover:text-[#f3f5f7] focus-visible:bg-[#f3f5f7]/12 focus-visible:text-[#f3f5f7]`}
                  style={{ height: TITLE_HEIGHT }}
                  onClick={onMinimize}
                >
                  <MinimizeGlyph />
                </button>
                <button
                  type="button"
                  aria-label={`${at.maximized ? 'Restore' : 'Maximize'} ${app.name}`}
                  className={`${control} hover:bg-[#f3f5f7]/12 hover:text-[#f3f5f7] focus-visible:bg-[#f3f5f7]/12 focus-visible:text-[#f3f5f7]`}
                  style={{ height: TITLE_HEIGHT }}
                  onClick={toggleMaximized}
                >
                  <MaximizeGlyph restore={at.maximized} />
                </button>
                <button
                  type="button"
                  aria-label={`Close ${app.name}`}
                  className={`${control} hover:bg-[#f29a8a] hover:text-[#0b0c0e] focus-visible:bg-[#f29a8a] focus-visible:text-[#0b0c0e]`}
                  style={{ height: TITLE_HEIGHT }}
                  onClick={() => close(app.id)}
                >
                  <CloseGlyph />
                </button>
              </>
            ) : (
              <>
                <span className={control} style={{ height: TITLE_HEIGHT }}>
                  <MinimizeGlyph />
                </span>
                <span className={control} style={{ height: TITLE_HEIGHT }}>
                  <MaximizeGlyph restore={at.maximized} />
                </span>
                <span className={control} style={{ height: TITLE_HEIGHT }}>
                  <CloseGlyph />
                </span>
              </>
            )}
          </span>
        </div>

        {app.id === 'records' ? (
          <RecordsRequest live={live} state={state} />
        ) : app.id === 'schema' ? (
          <SchemaViewer live={live} state={state} />
        ) : (
          <QueryTerminal live={live} state={state} />
        )}
      </div>

      {/* Resize handles, round the edges. A maximized window has none. */}
      {live &&
        !at.maximized &&
        !at.minimized &&
        HANDLES.map(({ edges, cursor, style }) => (
          <div
            key={edgeKey(edges)}
            aria-hidden
            data-resize={edgeKey(edges)}
            className="absolute touch-none"
            style={{ ...style, cursor }}
            onPointerDown={startResize(edges)}
          />
        ))}
    </motion.div>
  )
}

function Taskbar({
  current,
  state,
  live,
  solid,
  onMinimize,
}: {
  current: CurrentCase
  state: DesktopState
  live: boolean
  solid: boolean
  onMinimize: (id: AppId) => void
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const now = useClock()
  const front = frontWindow(state.windows)?.id

  return (
    <div
      className={`absolute inset-x-0 bottom-0 flex items-stretch border-t border-[#f3f5f7]/[0.14] text-[12.5px] transition-colors duration-700 ${solid ? 'bg-[#101114]/95' : 'bg-[#101114]/45'}`}
      style={{ height: TASKBAR_HEIGHT }}
    >
      {/* The bureau mark. */}
      <div className="flex items-center gap-2.5 border-r border-[#f3f5f7]/10 px-4">
        <BbiSeal size={24} className="text-[#f3f5f7]/85" />
        <span className="font-semibold tracking-[0.18em]">BBI</span>
      </div>

      {/* Open apps. */}
      <div className="flex items-stretch">
        {state.windows.map((w) => {
          const app = appById(w.id)
          const isFront = front === w.id
          const inner = (
            <>
              <app.Glyph size={15} />
              <span>{app.name}</span>
              <span
                aria-hidden
                className="absolute inset-x-2 bottom-0 h-[2px]"
                style={{
                  background: isFront ? app.accent : 'rgba(243,245,247,0.25)',
                  // A minimized app shows only a stub of its line, as on a real taskbar.
                  insetInline: w.minimized ? '38%' : undefined,
                }}
              />
            </>
          )
          const className = `relative flex items-center gap-2 border-0 border-r border-[#f3f5f7]/10 px-3.5 text-inherit ${
            isFront
              ? 'bg-[#f3f5f7]/[0.07]'
              : `bg-transparent ${w.minimized ? 'text-[#f3f5f7]/45' : 'text-[#f3f5f7]/65'}`
          }`
          return live ? (
            <button
              key={w.id}
              type="button"
              className={`${className} cursor-default outline-none hover:bg-[#f3f5f7]/[0.1] focus-visible:bg-[#f3f5f7]/[0.12]`}
              // As on a real taskbar: the window in front tucks away, any other comes to the front.
              aria-label={`${isFront ? 'Minimize' : w.minimized ? 'Restore' : 'Bring'} ${app.name}${isFront || w.minimized ? '' : ' to the front'}`}
              onClick={() => (isFront ? onMinimize(w.id) : state.focus(w.id))}
            >
              {inner}
            </button>
          ) : (
            <div key={w.id} className={className}>
              {inner}
            </div>
          )
        })}
      </div>

      {/* The case on the desk. */}
      <div className="mx-auto flex items-center gap-2.5 px-4">
        <span
          className={`h-[7px] w-[7px] ${bundle ? 'bg-[#f29a8a]' : 'bg-[#f3f5f7]/30'}`}
          aria-hidden
        />
        {bundle ? (
          <span>
            <span className="font-mono text-[#f29a8a]">{caseLabel(bundle.number)}</span>
            <span className="text-[#f3f5f7]/40"> · </span>
            <span className="text-[#f3f5f7]/85">{bundle.title}</span>
          </span>
        ) : (
          <span className="text-[#f3f5f7]/55">No open case</span>
        )}
      </div>

      {/* Status: network, agent, clock. */}
      <div className="flex items-center gap-5 border-l border-[#f3f5f7]/10 px-4 font-mono text-[11.5px] text-[#f3f5f7]/75">
        <span className="flex items-center gap-2" title="Connected to BBINET">
          <SignalGlyph />
          BBINET
        </span>
        <span>AGENT A-1147</span>
        <span className="flex flex-col items-end leading-[1.25] tabular-nums">
          <span className="text-[#f3f5f7]">{now.time}</span>
          <span className="text-[10.5px] text-[#f3f5f7]/50">{now.date}</span>
        </span>
      </div>
    </div>
  )
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The player's own clock, ticking each minute. */
function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(t)
  }, [])
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    date: `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`,
  }
}

// Glyphs: one 24-unit grid, 1.5 stroke, square caps and joins to match the sharp corners.

function Glyph({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className="shrink-0"
    >
      {children}
    </svg>
  )
}

/** A records tray with a request slip going out. */
function RecordsGlyph({ size }: { size: number }) {
  return (
    <Glyph size={size}>
      <path d="M3.75 13.5h4.5l1.5 2.25h4.5l1.5-2.25h4.5" />
      <path d="M3.75 13.5v6.75h16.5V13.5L18 6.75H6L3.75 13.5z" />
      <path d="M12 3v7.5M9.25 5.75 12 3l2.75 2.75" />
    </Glyph>
  )
}

/** A terminal window with a prompt. */
function QueryGlyph({ size }: { size: number }) {
  return (
    <Glyph size={size}>
      <path d="M3.75 4.5h16.5v15H3.75z" />
      <path d="M3.75 8.25h16.5" />
      <path d="m7.5 11.75 2.75 2.25-2.75 2.25M12.75 16.25h3.75" />
    </Glyph>
  )
}

/** Two tables, linked key to key. */
function SchemaGlyph({ size }: { size: number }) {
  return (
    <Glyph size={size}>
      <path d="M3 3.75h8.25v7.5H3zM3 6.75h8.25" />
      <path d="M12.75 12.75H21v7.5h-8.25zM12.75 15.75H21" />
      <path d="M7.125 11.25v6h5.625" />
    </Glyph>
  )
}

/** Minimize: a bar along the bottom. */
function MinimizeGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={11}
      height={11}
      stroke="currentColor"
      strokeWidth={1.2}
    >
      <path d="M1.5 9.5h9" />
    </svg>
  )
}

/** Maximize: one square. Restore: two, overlapping. */
function MaximizeGlyph({ restore }: { restore: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={11}
      height={11}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
    >
      {restore ? (
        <>
          <rect x="1" y="3.5" width="7.5" height="7.5" />
          <path d="M3.5 3.5V1h7.5v7.5H8.5" />
        </>
      ) : (
        <rect x="1.5" y="1.5" width="9" height="9" />
      )}
    </svg>
  )
}

function CloseGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={11}
      height={11}
      stroke="currentColor"
      strokeWidth={1.4}
    >
      <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" />
    </svg>
  )
}

/** Signal bars. */
function SignalGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 14 12" width={14} height={12} fill="currentColor">
      <rect x="0" y="8" width="2.5" height="4" />
      <rect x="4" y="5.5" width="2.5" height="6.5" />
      <rect x="8" y="3" width="2.5" height="9" />
      <rect x="12" y="0" width="2" height="12" opacity="0.35" />
    </svg>
  )
}
