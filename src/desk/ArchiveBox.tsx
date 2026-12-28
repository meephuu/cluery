// The case archive: a cardboard box of case files. It stands on the desk; opened, the player looks down into
// it, goes through the folders (wheel, swipe, arrow keys, or a click on one) and puts one on the desk.
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { caseLabel } from '../case/load'
import type { ScheduleEntry } from '../case/types'
import { caseRecord, type CaseRecord } from '../state/caseRecord'
import { useProgressStore } from '../state/progress'
import { BbiSeal } from './BbiSeal'
import { formatDuration } from './closing'
import { DeskObject } from './DeskObject'
import { Fields, Label } from './forms'
import { ARCHIVE_PUSHED, LAYOUT, SCENE } from './layout'
import { Stamp } from './paper'
import { manilaStyle } from './textures'

const art = (name: string) => `${import.meta.env.BASE_URL}art/desk/${name}.webp`

/** The box where it stands on the desk, seen from above, its far side past the edge of the lamp light. */
export function ArchiveBox({
  onOpen,
  away,
  pushed,
}: {
  onOpen: () => void
  away: boolean
  /** Pushed back, out of the way of the open case file. */
  pushed: boolean
}) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={false}
      animate={{ y: pushed ? ARCHIVE_PUSHED : 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.4, ease: [0.3, 0.1, 0.2, 1] }}
    >
      <DeskObject
        box={LAYOUT.archive}
        label="Look through the case archive"
        tag="Case archive"
        tagAt={{ x: 205, y: 340 }}
        height={1.6}
        onActivate={onOpen}
        className={away ? 'opacity-0' : undefined}
      >
        <img
          src={art('archive-box')}
          alt=""
          draggable={false}
          className="block h-full w-full brightness-125"
        />
        {/* On its label. */}
        <span
          aria-hidden
          className="absolute -translate-x-1/2 font-stamp text-[19px] leading-none tracking-[0.08em] text-ink/75"
          style={{ left: 272, top: 294, scale: '1 0.85' }}
        >
          ARCHIVE
        </span>
      </DeskObject>
    </motion.div>
  )
}

/** The up-close pictures (scripts/art/archive_box.py), and the front wall's top edge, in scene units. */
const CLOSE_UP = { x: 332.5, y: 127, width: 935, height: 875 }
const RIM = 590
/** Just under the hole in the front wall, which shows the folders behind it. */
const HOLE_FOOT = 710
const FOLDER = { width: 780, height: 380, tab: 34 }
/** Where the folder being looked at stands: pulled up, its top edge here. */
const UP = 262
/** How far the folders behind it show above it, one after the other. */
const BEHIND = [0, 40, 73, 100, 122, 138, 150]
const TAB = { width: 168, step: 186 }

/** Where a folder stands, `k` places behind the one being looked at (before it: in front, dropped back in). */
function standing(k: number) {
  if (k >= 0) {
    const last = BEHIND.length - 1
    return {
      y: UP - BEHIND[Math.min(k, last)],
      scale: 0.97 ** Math.min(k, last),
      dim: Math.min(k, last) * 0.1,
      hidden: k > last,
    }
  }
  return { y: RIM - 28 + 9 * (-k - 1), scale: 1.06, dim: 0.12, hidden: k < -3 }
}

/** This much wheel, or this long a swipe (in pixels), goes one folder on. */
const WHEEL_STEP = 50
const SWIPE_STEP = 60
/** A trackpad's long throw goes on at this pace at most, in ms. */
const WHEEL_PAUSE = 110

export function ArchiveBoxOpen({
  cases,
  thisWeek,
  onDesk,
  onChoose,
}: {
  /** What is in the box, front to back. */
  cases: ScheduleEntry[]
  /** The id of the case that is on this week. */
  thisWeek: string | undefined
  /** The id of the case on the desk now. */
  onDesk: string | undefined
  /** Puts a case on the desk. False if its file couldn't be loaded. */
  onChoose: (id: string) => Promise<boolean>
}) {
  const reduce = useReducedMotion()
  const progress = useProgressStore((s) => s.cases)
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      cases.findIndex((c) => c.id === onDesk),
    ),
  )
  const [fetching, setFetching] = useState(false)
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => dialog.current?.focus({ preventScroll: true }), [])

  const go = (to: number) => {
    setFailed(false)
    setAt(Math.min(Math.max(to, 0), cases.length - 1))
  }
  const choose = async (id: string) => {
    if (fetching) return
    setFetching(true)
    setFailed(false)
    // Put on the desk, the desk is laid out anew and this one is gone.
    if (!(await onChoose(id))) {
      setFetching(false)
      setFailed(true)
    }
  }

  const wheel = useRef({ sum: 0, last: 0 })
  const onWheel = (deltaY: number) => {
    const w = wheel.current
    const now = performance.now()
    if (now - w.last < WHEEL_PAUSE) return
    if (Math.sign(deltaY) !== Math.sign(w.sum)) w.sum = 0
    w.sum += deltaY
    if (Math.abs(w.sum) < WHEEL_STEP) return
    go(at + Math.sign(w.sum))
    wheel.current = { sum: 0, last: now }
  }

  /** A press that became a swipe doesn't also click the folder it ends on. */
  const swiped = useRef(false)
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    swiped.current = false
    if (e.button !== 0) return
    const from = { y: e.clientY, at }
    const move = (ev: globalThis.PointerEvent) => {
      const steps = Math.trunc((from.y - ev.clientY) / SWIPE_STEP)
      if (steps !== 0) swiped.current = true
      if (swiped.current) go(from.at + steps)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const to = {
      ArrowDown: at + 1,
      ArrowRight: at + 1,
      ArrowUp: at - 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: cases.length - 1,
    }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      go(to)
      // The folder that had the keyboard may have dropped back into the box.
      dialog.current?.focus({ preventScroll: true })
    } else if (e.key === 'Enter' && e.target === e.currentTarget && up && up.id !== onDesk) {
      void choose(up.id)
    }
  }

  const up = cases[at] as ScheduleEntry | undefined
  const desk = LAYOUT.archive
  const onItsSpot = {
    x: desk.x + desk.width / 2 - SCENE.width / 2,
    y: desk.y + desk.height / 2 - (CLOSE_UP.y + CLOSE_UP.height / 2),
    scale: 0.38,
    opacity: 0,
  }

  return (
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Case archive"
      tabIndex={-1}
      className="pointer-events-none! absolute inset-0 touch-none text-ink outline-none select-none [&_[data-hit]]:pointer-events-auto"
      style={{ transformOrigin: `50% ${CLOSE_UP.y + CLOSE_UP.height / 2}px` }}
      initial={reduce ? { opacity: 0 } : onItsSpot}
      animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      exit={reduce ? { opacity: 0 } : onItsSpot}
      transition={reduce ? { duration: 0.15 } : { duration: 0.45, ease: [0.3, 0.1, 0.2, 1] }}
      onWheel={(e) => onWheel(e.deltaY)}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onClickCapture={(e) => {
        if (swiped.current) e.stopPropagation()
      }}
    >
      <p role="status" className="sr-only">
        {up
          ? `${caseLabel(up.number)}: ${up.title}. ${STATUS[caseRecord(progress[up.id]).status]}. ${at + 1} of ${cases.length}.`
          : 'The box is empty.'}
      </p>
      <Wall name="archive-box-back" top={CLOSE_UP.y + 35} />
      {/* Their order in the box is their own business: all of them stand behind the front wall. */}
      <ul
        className="absolute inset-0 isolate m-0 list-none p-0"
        // Nothing of them below the hand hole: the box is narrower there than they are.
        style={{ clipPath: `inset(-200px 0 ${SCENE.height - HOLE_FOOT}px 0)` }}
      >
        {cases.map((entry, i) => {
          const { y, scale, dim, hidden } = standing(i - at)
          return (
            <motion.li
              key={entry.id}
              className="absolute top-0 origin-top"
              style={{
                left: (SCENE.width - FOLDER.width) / 2,
                width: FOLDER.width,
                height: FOLDER.height,
                zIndex: cases.length - i,
              }}
              initial={false}
              animate={{ y, scale, opacity: hidden ? 0 : 1 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 260, damping: 28, mass: 0.8 }
              }
              inert={hidden}
            >
              <Folder
                entry={entry}
                record={caseRecord(progress[entry.id])}
                tabAt={26 + (i % 4) * TAB.step}
                up={i === at}
                thisWeek={entry.id === thisWeek}
                onDesk={entry.id === onDesk}
                fetching={fetching}
                failed={failed}
                onChoose={() => void choose(entry.id)}
              />
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#120a05]"
                style={{ top: -FOLDER.tab, clipPath: tabbed(26 + (i % 4) * TAB.step) }}
                initial={false}
                animate={{ opacity: dim }}
                transition={{ duration: reduce ? 0 : 0.25 }}
              />
              {i !== at && (
                <button
                  type="button"
                  data-hit=""
                  aria-label={`${caseLabel(entry.number)}: ${entry.title}`}
                  className="absolute inset-x-0 bottom-0 cursor-pointer border-0 bg-transparent outline-none focus-visible:bg-[#e9d36b]/45"
                  style={{ top: -FOLDER.tab, clipPath: tabbed(26 + (i % 4) * TAB.step) }}
                  onClick={() => go(i)}
                />
              )}
            </motion.li>
          )
        })}
      </ul>
      <Wall name="archive-box-front" top={RIM}>
        <div className="absolute top-[610px] left-[238px] flex h-[158px] w-[446px] flex-col items-center justify-center gap-1.5 text-center">
          <BbiSeal size={46} className="text-ink/75" />
          <p className="m-0 font-doc text-[11px] font-semibold tracking-[0.16em] uppercase">
            Bellmont Bureau of Investigation
          </p>
          <p className="m-0 font-stamp text-[27px] leading-none tracking-[0.1em] text-ink/85">
            CASE ARCHIVE
          </p>
        </div>
      </Wall>
      {cases.length > 1 && (
        <div
          data-hit=""
          className="absolute top-[330px] left-[1292px] z-20 flex w-[74px] flex-col items-center gap-2 font-typewriter text-ink"
        >
          <Step label="Previous case" disabled={at === 0} onClick={() => go(at - 1)}>
            ▲
          </Step>
          <span aria-hidden className="bg-[#ece2c9] px-2 py-1 text-[16px]">
            {at + 1} / {cases.length}
          </span>
          <Step label="Next case" disabled={at === cases.length - 1} onClick={() => go(at + 1)}>
            ▼
          </Step>
        </div>
      )}
    </motion.div>
  )
}

/** The outline of a folder with its tab at `x`, for the shade over it and for where it takes clicks. */
const tabbed = (x: number) =>
  `polygon(0 ${FOLDER.tab}px, ${x}px ${FOLDER.tab}px, ${x}px 0, ${x + TAB.width}px 0, ${x + TAB.width}px ${FOLDER.tab}px, 100% ${FOLDER.tab}px, 100% 100%, 0 100%)`

/** One of the box's walls: a picture the clicks go through, to the folders or to the desk behind. */
function Wall({
  name,
  top,
  children,
}: {
  name: string
  /** Where it begins to take clicks. */
  top: number
  children?: React.ReactNode
}) {
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: CLOSE_UP.x, top: CLOSE_UP.y, width: CLOSE_UP.width, height: CLOSE_UP.height }}
    >
      {/* The box itself isn't the desk behind it: a click on it doesn't put it back. */}
      <div
        data-hit=""
        className="absolute inset-x-[4%] bottom-[3%]"
        style={{ top: top - CLOSE_UP.y }}
      />
      <img src={art(name)} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  )
}

function Step({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-[52px] w-[60px] cursor-pointer border-0 bg-[#ece2c9] text-[20px] text-ink shadow-[3px_4px_8px_rgba(0,0,0,0.45)] outline-none focus-visible:ring-4 focus-visible:ring-[#e9d36b] disabled:cursor-default disabled:text-ink/25"
    >
      {children}
    </button>
  )
}

const STATUS: Record<CaseRecord['status'], string> = {
  new: 'Not opened',
  open: 'Open',
  closed: 'Closed',
}

/** A case's folder: number on the tab; pulled up, what the case is and how the player did on it. */
function Folder({
  entry,
  record,
  tabAt,
  up,
  thisWeek,
  onDesk,
  fetching,
  failed,
  onChoose,
}: {
  entry: ScheduleEntry
  record: CaseRecord
  tabAt: number
  up: boolean
  thisWeek: boolean
  onDesk: boolean
  fetching: boolean
  failed: boolean
  onChoose: () => void
}) {
  return (
    <>
      <div
        data-hit=""
        className="absolute flex items-center justify-center rounded-t-[9px] font-typewriter text-[17px] tracking-[0.08em] text-ink/85"
        style={{
          ...manilaStyle(),
          left: tabAt,
          top: -FOLDER.tab,
          width: TAB.width,
          height: FOLDER.tab + 4,
        }}
      >
        {caseLabel(entry.number)}
      </div>
      <div
        data-hit=""
        className="absolute inset-0 rounded-[4px] shadow-[inset_0_0_30px_rgba(90,60,20,0.35),0_-3px_10px_rgba(0,0,0,0.22)]"
        style={manilaStyle()}
        inert={!up}
        aria-hidden={!up}
      >
        <div
          className={`flex justify-between gap-8 px-9 pt-6 transition-opacity duration-200 motion-reduce:transition-none ${up ? '' : 'opacity-0'}`}
        >
          <div className="min-w-0 flex-1">
            <Label className="text-[12px]!">{thisWeek ? 'This week’s case' : 'Case file'}</Label>
            <h2 className="m-0 mt-1 font-typed text-[30px] leading-[1.1] font-bold">
              {entry.title}
            </h2>
            <p className="m-0 mt-2.5 text-[18px] leading-none tracking-[0.1em]">
              <span aria-hidden>
                {'●'.repeat(entry.difficulty) + '○'.repeat(5 - entry.difficulty)}
              </span>
              <span className="sr-only">Difficulty {entry.difficulty} of 5</span>
            </p>
            <p className="m-0 mt-3.5 max-w-[430px] font-typed text-[17px] leading-[1.35]">
              {entry.tagline}
            </p>
          </div>
          <div className="flex w-[236px] shrink-0 flex-col items-center">
            <div className="pt-1">
              <Stamp rotate={-5} size={record.status === 'new' ? 21 : 27}>
                {STATUS[record.status]}
              </Stamp>
            </div>
            {record.status === 'closed' && (
              <Fields
                className="mt-5 w-full grid-cols-[120px_1fr]! whitespace-nowrap font-typed text-[15px] [&_dt_span]:text-[11.5px] [&_dt_span]:tracking-[0.08em]"
                gap="gap-y-0.5"
                rows={[
                  ['Time', record.playedMs === undefined ? '—' : formatDuration(record.playedMs)],
                  ['Wrong answers', String(record.wrong)],
                  ['Hints read', String(record.hintsRead)],
                ]}
              />
            )}
            <div className={record.status === 'closed' ? 'mt-4 w-full' : 'mt-12 w-full'}>
              {onDesk ? (
                <p className="m-0 text-center font-typewriter text-[17px] text-ink/65">
                  On your desk now
                </p>
              ) : (
                <button
                  type="button"
                  disabled={fetching}
                  onClick={onChoose}
                  className="h-[46px] w-full cursor-pointer rounded-[3px] border-[1.5px] border-ink/55 bg-[#efe6d2] font-typewriter text-[18px] text-ink shadow-[2px_3px_5px_rgba(0,0,0,0.25)] outline-none hover:border-ink focus-visible:ring-4 focus-visible:ring-[#e9d36b] disabled:text-ink/50"
                >
                  Put it on the desk
                </button>
              )}
              {failed && (
                <p role="alert" className="m-0 mt-2 text-center font-typed text-[14px]">
                  That file didn’t come up. Try again.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
