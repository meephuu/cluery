import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { caseLabel, type CurrentCase } from '../case/load'
import { BbiSeal } from './BbiSeal'
import { RecordsRequest } from './RecordsRequest'
import { SchemaViewer } from './SchemaViewer'
import type { AppId, AppWindow, DesktopState } from './desktopState'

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
  /** What the app is for, shown while it is coming online. */
  purpose: string
  /** Its accent: a small notch on the icon and the window's title bar. */
  accent: string
  Glyph: (props: { size: number }) => ReactNode
}

const APPS: App[] = [
  {
    id: 'records',
    name: 'Records Request',
    purpose: 'Ask Bellmont’s organisations to hand over their tables.',
    accent: '#f2c27b',
    Glyph: RecordsGlyph,
  },
  {
    id: 'query',
    name: 'Query Terminal',
    purpose: 'Question the tables you hold, in SQL.',
    accent: '#f3f5f7',
    Glyph: QueryGlyph,
  },
  {
    id: 'schema',
    name: 'Schema Viewer',
    purpose: 'See what each table holds and how the tables link up.',
    accent: '#b4a8f5',
    Glyph: SchemaGlyph,
  },
]

const appById = (id: AppId) => APPS.find((a) => a.id === id)!

/** The screen itself: near-black, a touch lighter behind the seal. */
export const SCREEN_BACKGROUND =
  'radial-gradient(ellipse 70% 80% at 50% 44%, #15171a 0%, #0b0c0e 55%, #060708 100%)'

const TASKBAR_HEIGHT = 44
/** Window sizes: an app that's built gets the room it needs; the rest still say they're coming. */
const WINDOW_SIZE: Record<AppId, { width: number; height: number }> = {
  records: { width: 860, height: 560 },
  query: { width: 600, height: 272 },
  schema: { width: 860, height: 660 },
}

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
        // Esc closes the front window before it puts the computer down.
        const front = windows.at(-1)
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
        {windows.map((w, i) => (
          <Window
            key={w.id}
            app={appById(w.id)}
            at={w}
            front={i === windows.length - 1}
            live={live}
            state={state}
          />
        ))}
      </AnimatePresence>

      <Taskbar current={current} state={state} live={live} solid={live || solid} />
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

function Window({
  app,
  at,
  front,
  live,
  state,
}: {
  app: App
  at: AppWindow
  front: boolean
  live: boolean
  state: DesktopState
}) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const { close, focus, move } = state
  const size = WINDOW_SIZE[app.id]

  useEffect(() => {
    if (live && front) root.current?.focus({ preventScroll: true })
  }, [live, front])

  /** Drag by the title bar, kept on the screen above the taskbar. */
  const startDrag = (e: React.PointerEvent) => {
    if (!live || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    focus(app.id)
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    // Screen pixels per desktop unit, in case the desktop is drawn scaled.
    const desk = root.current?.parentElement
    const k = desk ? desk.getBoundingClientRect().width / desk.offsetWidth : 1
    const area = { width: desk?.offsetWidth ?? 1600, height: desk?.offsetHeight ?? 900 }
    const from = { x: e.clientX, y: e.clientY, ax: at.x, ay: at.y }
    const onMove = (ev: PointerEvent) => {
      const x = from.ax + (ev.clientX - from.x) / k
      const y = from.ay + (ev.clientY - from.y) / k
      move(
        app.id,
        Math.min(Math.max(x, -size.width + 120), area.width - 120),
        Math.min(Math.max(y, 0), area.height - TASKBAR_HEIGHT - 36),
      )
    }
    const onUp = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
  }

  return (
    <motion.div
      ref={root}
      role={live ? 'dialog' : undefined}
      aria-label={live ? app.name : undefined}
      tabIndex={live ? -1 : undefined}
      className="absolute flex flex-col overflow-hidden rounded-[2px] outline-none"
      style={{
        left: at.x,
        top: at.y,
        width: size.width,
        height: size.height,
        background: '#0d0e10',
        border: `1px solid rgba(243,245,247,${front ? 0.32 : 0.16})`,
        boxShadow: front
          ? '0 22px 48px rgba(0,0,0,0.6), 0 4px 10px rgba(0,0,0,0.4)'
          : '0 10px 24px rgba(0,0,0,0.45)',
      }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={() => live && focus(app.id)}
    >
      {/* Title bar */}
      <div
        className={`flex h-[34px] shrink-0 items-center gap-2.5 border-b pl-3 ${
          front ? 'border-[#f3f5f7]/20 bg-[#1a1c20]' : 'border-[#f3f5f7]/10 bg-[#131417]'
        }`}
        onPointerDown={startDrag}
      >
        <span aria-hidden className="h-[9px] w-[9px] shrink-0" style={{ background: app.accent }} />
        <app.Glyph size={16} />
        <span
          className={`text-[12.5px] font-medium ${front ? 'text-[#f3f5f7]' : 'text-[#f3f5f7]/55'}`}
        >
          {app.name}
        </span>
        {live ? (
          <button
            type="button"
            aria-label={`Close ${app.name}`}
            className="ml-auto flex h-[34px] w-[44px] cursor-default items-center justify-center border-0 bg-transparent text-[#f3f5f7]/70 outline-none hover:bg-[#f29a8a] hover:text-[#0b0c0e] focus-visible:bg-[#f29a8a] focus-visible:text-[#0b0c0e]"
            onClick={() => close(app.id)}
          >
            <CloseGlyph />
          </button>
        ) : (
          <span className="ml-auto flex h-[34px] w-[44px] items-center justify-center text-[#f3f5f7]/70">
            <CloseGlyph />
          </span>
        )}
      </div>

      {app.id === 'records' ? (
        <RecordsRequest live={live} state={state} />
      ) : app.id === 'schema' ? (
        <SchemaViewer live={live} state={state} />
      ) : (
        <ComingOnline app={app} />
      )}
    </motion.div>
  )
}

/** The body of an app that is not built yet. */
function ComingOnline({ app }: { app: App }) {
  return (
    <div className="flex flex-1 gap-7 px-8 py-7">
      <span className="mt-1 text-[#f3f5f7]/80">
        <app.Glyph size={44} />
      </span>
      <div className="flex flex-1 flex-col">
        <p className="text-[19px] leading-snug font-semibold text-balance">
          {app.name} is coming online.
        </p>
        <p className="mt-2 max-w-[46ch] text-[14px] leading-[1.55] text-[#f3f5f7]/70">
          {app.purpose} Bureau IT is still wiring it into this terminal.
        </p>
        <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 border-t border-[#f3f5f7]/12 pt-3 font-mono text-[11.5px]">
          <dt className="text-[#f3f5f7]/45">STATUS</dt>
          <dd className="flex items-center gap-2 text-[#f2c27b]">
            <span className="h-[6px] w-[6px] bg-[#f2c27b]" />
            Awaiting clearance
          </dd>
          <dt className="text-[#f3f5f7]/45">BUILD</dt>
          <dd className="text-[#f3f5f7]/70">BBI-OS 4.2 · Ashbury</dd>
        </dl>
      </div>
    </div>
  )
}

function Taskbar({
  current,
  state,
  live,
  solid,
}: {
  current: CurrentCase
  state: DesktopState
  live: boolean
  solid: boolean
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const now = useClock()
  const front = state.windows.at(-1)?.id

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
                style={{ background: isFront ? app.accent : 'rgba(243,245,247,0.25)' }}
              />
            </>
          )
          const className = `relative flex items-center gap-2 border-0 border-r border-[#f3f5f7]/10 px-3.5 text-inherit ${
            isFront ? 'bg-[#f3f5f7]/[0.07]' : 'bg-transparent text-[#f3f5f7]/65'
          }`
          return live ? (
            <button
              key={w.id}
              type="button"
              className={`${className} cursor-default outline-none hover:bg-[#f3f5f7]/[0.1] focus-visible:bg-[#f3f5f7]/[0.12]`}
              aria-label={`Bring ${app.name} to the front`}
              onClick={() => state.focus(w.id)}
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
