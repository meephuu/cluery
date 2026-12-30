import {
  animate,
  motion,
  motionValue,
  useIsPresent,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { caseLabel, type CurrentCase } from '../case/load'
import type { CaseBundle, EvidenceItem } from '../case/types'
import { useInvestigation, type Investigation } from '../investigation/investigation'
import { readProgress, saveProgress, useSaveProgress } from '../state/progress'
import { Alert } from './Alert'
import { FolderCover, type ClosedCover } from './folders'
import { ASSIGNED_BY, longDate } from './bureau'
import { Fields, Label, Letterhead } from './forms'
import {
  bounds,
  FOLDER_ART,
  folderScaleOver,
  LAYOUT,
  OCCUPIED,
  overlaps,
  SCENE,
  SHEET,
  type Box,
} from './layout'
import { Stamp } from './paper'
import { SolutionSlip } from './Solution'
import { manilaStyle, paperStyle } from './textures'
import { WarrantPaper } from './Warrant'
import { EvidenceContent } from './Evidence'

const TAB_HEIGHT = 38
const ART = FOLDER_ART.weekly

/**
 * Where the open folder lies: exactly where the folder lay on the desk. `from` is the folder's measured
 * on-screen bounding box (the desk is tilted and the folder turned), so undo the turn to get its size.
 */
function placeOver(from: Box): CSSProperties {
  const scale = folderScaleOver(from)
  return {
    position: 'absolute',
    left: from.x + from.width / 2 - ART.width / 2,
    top: from.y + from.height / 2 - ART.height / 2,
    width: ART.width,
    height: ART.height,
    scale,
    rotate: `${LAYOUT.weeklyFolder.rotate ?? 0}deg`,
  }
}

/** How long the papers take to slide back into the folder before the cover shuts, in seconds. */
const HOMING = 0.3

/** The folder stays put; only the cover moves. Closing waits for the papers and the cover. */
const stay: Variants = {
  open: { opacity: 1 },
  closed: { opacity: 1, transition: { delay: HOMING + 0.4 } },
}

/** The cover swings open to the left on its spine; on the way back it waits for the papers, then shuts. */
const flip: Variants = {
  closed: { rotateY: 0, transition: { delay: HOMING + 0.02, duration: 0.34, ease: 'easeIn' } },
  open: { rotateY: -180, transition: { duration: 0.6, ease: [0.3, 0.1, 0.2, 1] } },
}

/**
 * The weekly case folder, opened where it lies on the desk: the cover swings over to the left (empty
 * inside) and the loose papers lie on the right half. The player can bring any of them to the front
 * and drag them to free desk. Clicking the open cover brings the camera up close on the whole folder
 * (`onExpand`); "close the file" at the foot of its spine shuts it (`shut`, papers sliding home before
 * the cover comes down). Solving the case shuts it too, and CLOSED is stamped on its cover (`closed`). A shut
 * folder opens again when clicked.
 */
export function OpenCaseFolder({
  current,
  from,
  taken = [],
  shut = false,
  closed,
  settled = false,
  onShut,
  onReopen,
  expanded = false,
  onExpand,
  onStartOver,
  onReadSolution,
}: {
  current: CurrentCase
  from: Box
  /** More of the desk the papers may not be dropped on, such as wherever the notebook lies now. */
  taken?: Box[]
  /** The folder is shut on the desk. */
  shut?: boolean
  /** The case is over: the cover carries its stamp, and the solution is in the file. */
  closed?: ClosedCover
  /** It was open before the player came back to the desk: it lies there as they left it, without opening again. */
  settled?: boolean
  /** The player shuts the open folder. */
  onShut?: () => void
  /** The player opens the shut folder again. */
  onReopen?: () => void
  /** The camera is up close on the open folder, so every paper can be read. */
  expanded?: boolean
  /** The player asks to see the whole open folder up close. */
  onExpand?: () => void
  /** The player throws away what they did on the case, to start it over. */
  onStartOver?: () => void
  /** The player picks up the solution, which lies in the file once the case is over. */
  onReadSolution?: () => void
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const present = useIsPresent()
  /** The cover has finished opening: the papers may now be dragged over it. */
  const [coverOpen, setCoverOpen] = useState(settled && !shut)
  /** Closing: the papers are back in the folder, so the cover can shut over them. */
  const [homed, setHomed] = useState(settled && shut)
  const region = useRef<HTMLDivElement>(null)

  /** The player asked to start over: an alert asks if they're sure. */
  const [asking, setAsking] = useState(false)
  const startOver = useRef<HTMLButtonElement>(null)

  // The desk folder that was clicked is gone, so keyboard focus moves into the open file. A file that was
  // open all along takes no focus.
  const [cameBack] = useState(settled)
  useEffect(() => {
    if (!cameBack) region.current?.focus({ preventScroll: true })
  }, [cameBack])

  const closing = !present || shut
  const [wasClosing, setWasClosing] = useState(closing)
  if (wasClosing !== closing) {
    setWasClosing(closing)
    // Opened again: the papers stay under the cover until it has swung clear.
    if (!closing) {
      setHomed(false)
      setCoverOpen(false)
    }
  }
  useEffect(() => {
    if (!closing) return
    const t = window.setTimeout(() => setHomed(true), HOMING * 1000)
    return () => window.clearTimeout(t)
  }, [closing])

  const reopen = useRef<HTMLButtonElement>(null)
  // Shutting it leaves the keyboard on the folder, ready to open it again.
  const wasShut = useRef(cameBack && shut)
  useEffect(() => {
    if (shut && !wasShut.current) reopen.current?.focus({ preventScroll: true })
    wasShut.current = shut
  }, [shut])

  return (
    <motion.div
      ref={region}
      role="region"
      tabIndex={-1}
      className="outline-none"
      data-case-file
      aria-label={bundle ? `Case file: ${bundle.title}` : 'Weekly case file'}
      style={placeOver(from)}
      variants={stay}
      initial={settled ? false : 'closed'}
      animate={shut ? 'closed' : 'open'}
      exit="closed"
      onClick={(e) => e.stopPropagation()}
    >
      {/* The back of the folder. The papers lie on it, above the open cover once it is open. */}
      <div
        className="absolute inset-x-0 bottom-0 rounded-[4px] shadow-[18px_26px_30px_rgba(6,3,1,0.55)]"
        style={{ ...manilaStyle('inside'), top: TAB_HEIGHT }}
      />
      <div
        className="absolute inset-x-0 bottom-0"
        style={{ top: TAB_HEIGHT, zIndex: coverOpen && !homed ? 5 : 0 }}
        inert={shut}
      >
        <PaperPile
          current={current}
          home={closing}
          taken={taken}
          onReadSolution={closed && onReadSolution}
        />
      </div>

      {/* The cover, hinged on its left edge. Front: the folder cover. Back: plain manila. Clicks go through
          it: the buttons below take them, and beside its tab lies the archive box. */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        // The perspective is the cover's own, not the folder's: a perspective on the folder would make
        // the browser draw the papers as a resampled picture too, and their text would blur.
        style={{
          transformOrigin: 'left center',
          transformStyle: 'preserve-3d',
          transformPerspective: 2400,
        }}
        variants={flip}
        onAnimationComplete={(definition) => {
          if (definition === 'open') setCoverOpen(true)
        }}
      >
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
          <FolderCover current={current} closed={closed} faceDown={coverOpen && !shut} />
        </div>
        <div
          className="absolute inset-x-0 bottom-0 rounded-[4px] shadow-[-12px_20px_26px_rgba(6,3,1,0.45)]"
          style={{
            ...manilaStyle('inside'),
            top: TAB_HEIGHT,
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        />
      </motion.div>

      {/* The open cover, lying to the left: clicking it brings the camera up close on the whole open
          folder. Under the papers, so one dragged onto the cover is picked up instead. Up close it does
          nothing more (the put-down tab goes back). */}
      {!shut && coverOpen && onExpand && (
        <button
          type="button"
          aria-label={
            bundle ? `Read the case file up close: ${bundle.title}` : 'Read the case file up close'
          }
          className={`group absolute right-full bottom-0 w-full rounded-[4px] border-0 bg-transparent outline-none focus-visible:ring-4 focus-visible:ring-amber-200/60 ${expanded ? '' : 'cursor-pointer'}`}
          style={{ top: TAB_HEIGHT, zIndex: 1 }}
          inert={expanded}
          onClick={onExpand}
        >
          {/* Along the spine, the part of the open cover that is always in view: at its head. */}
          <span
            className={`absolute top-8 right-6 rotate-180 font-typewriter text-[13px] tracking-[0.08em] whitespace-nowrap text-ink/45 transition-[color,opacity] duration-200 [writing-mode:vertical-rl] group-hover:text-ink/75 group-focus-visible:text-ink/75 ${expanded ? 'opacity-0' : 'opacity-100'}`}
          >
            read the file ⤢
          </span>
        </button>
      )}

      {/* At the foot of the spine, below "read the file": swings the cover back over the papers. Over the
          cover's own button, so it shuts the file rather than reading it. */}
      {!shut && coverOpen && onShut && (
        <button
          type="button"
          aria-label={bundle ? `Close the case file: ${bundle.title}` : 'Close the case file'}
          className="absolute cursor-pointer rounded-[3px] border-0 bg-transparent px-1 py-2 font-typewriter text-[13px] tracking-[0.08em] whitespace-nowrap text-ink/45 outline-none [writing-mode:vertical-rl] hover:text-ink/75 focus-visible:text-ink/75 focus-visible:ring-4 focus-visible:ring-amber-200/60"
          style={{ right: 'calc(100% + 29px)', bottom: 24, zIndex: 2, rotate: '180deg' }}
          onClick={onShut}
        >
          close the file ↶
        </button>
      )}

      {/* Between the two, for a case already worked on: throws it all away, after asking. */}
      {!shut && coverOpen && onStartOver && (
        <button
          ref={startOver}
          type="button"
          aria-label={bundle ? `Start the case over: ${bundle.title}` : 'Start the case over'}
          className="absolute cursor-pointer rounded-[3px] border-0 bg-transparent px-1 py-2 font-typewriter text-[13px] tracking-[0.08em] whitespace-nowrap text-ink/45 outline-none [writing-mode:vertical-rl] hover:text-ink/75 focus-visible:text-ink/75 focus-visible:ring-4 focus-visible:ring-amber-200/60"
          style={{ right: 'calc(100% + 29px)', bottom: 184, zIndex: 2, rotate: '180deg' }}
          onClick={() => setAsking(true)}
        >
          start over ⟲
        </button>
      )}
      {asking && !shut && onStartOver && (
        <Alert
          title="Start this case over?"
          no="Keep it"
          yes="Start over"
          onNo={() => {
            setAsking(false)
            startOver.current?.focus({ preventScroll: true })
          }}
          onYes={onStartOver}
        >
          Everything you did on {bundle?.title ?? 'this case'} goes in the bin: tables, warrants,
          queries and your report. You can’t get it back.
        </Alert>
      )}

      {shut && onReopen && (
        <button
          ref={reopen}
          type="button"
          aria-label={
            bundle ? `Open the case file again: ${bundle.title}` : 'Open the case file again'
          }
          className="absolute inset-0 z-10 cursor-pointer rounded-[4px] border-0 bg-transparent outline-none focus-visible:ring-4 focus-visible:ring-amber-200/60"
          onClick={onReopen}
        />
      )}
    </motion.div>
  )
}

/** 'briefing', 'card', 'evidence', 'solution', or 'warrant-<objective id>' for each warrant granted. */
type PaperId = string
type Offset = { x: number; y: number }

interface Paper {
  id: PaperId
  label: string
  /** Where it lies when the folder opens, in folder units: off from the others, as real papers do. */
  at: { x: number; y: number; width: number; height: number; rotate: number }
  style: CSSProperties
  content: ReactNode
  /** Slips in under the papers already there when it first appears (the evidence), not on top. */
  under?: boolean
  /** A photo or bag draws its own edges and shadow, and turns over in the air: nothing clips it or scrolls. */
  fixed?: boolean
}

/** The papers lie on the folder's back, below the tab, in folder units. */
const PILE = { width: ART.width, height: ART.height - TAB_HEIGHT }

/**
 * For a paper that hangs out past the folder's edges (or pokes out once turned): the offset that brings it
 * inside, where it slides while the cover is shut so the cover hides it. Undefined if it lies inside.
 */
function tuckInside(at: Paper['at']): Offset | undefined {
  const turn = (Math.abs(at.rotate) * Math.PI) / 180
  // Half of what the turn adds to each side, and a little margin.
  const mx = (at.height * Math.sin(turn)) / 2 + 8
  const my = (at.width * Math.sin(turn)) / 2 + 8
  const inside = (v: number, size: number, max: number, m: number) =>
    Math.min(Math.max(v, m), max - size - m)
  const x = inside(at.x, at.width, PILE.width, mx) - at.x
  const y = inside(at.y, at.height, PILE.height, my) - at.y
  return x || y ? { x, y } : undefined
}

/**
 * Where each piece of evidence lies when the folder opens, in folder units: under the bureau's papers,
 * the photos and bags poking out at the edges so the player sees there is more in the file.
 */
function evidenceSpot(item: EvidenceItem, i: number): Paper['at'] {
  if (item.kind === 'bag')
    return { x: -140 + 40 * (i % 2), y: 300 + 30 * (i % 2), width: 300, height: 390, rotate: -6 }
  return { x: 200 - 30 * (i % 2), y: 440, width: 300, height: 252, rotate: 3 - 2 * (i % 2) }
}

function papersFor(
  current: CurrentCase,
  bundle: CaseBundle | undefined,
  checkpoints: Investigation['checkpoints'],
  onReadSolution: (() => void) | undefined,
): Paper[] {
  const papers: Paper[] = [
    {
      id: 'briefing',
      label: 'Briefing',
      at: { x: 10, y: 26, ...SHEET, rotate: 0.5 },
      style: paperStyle(),
      content: <Briefing current={current} bundle={bundle} />,
    },
  ]
  if (bundle) {
    papers.push({
      id: 'card',
      label: 'Case card',
      at: { x: 118, y: 6, width: 360, height: 264, rotate: -3 },
      style: { backgroundColor: '#f6f1e4' },
      content: <CaseCard bundle={bundle} />,
    })
    if (bundle.evidence.length > 0) {
      papers.push({
        id: 'evidence',
        label: 'Evidence list',
        at: { x: 30, y: 442, width: 370, height: 250, rotate: 2.4 },
        style: { backgroundColor: '#f1ead9' },
        content: <EvidenceList bundle={bundle} />,
      })
    }
    // The evidence itself: photos and bags, under the bureau's papers.
    bundle.evidence.forEach((item, i) => {
      papers.push({
        id: `item-${item.id}`,
        label: item.kind === 'bag' ? `Evidence bag: ${item.title}` : `Photo: ${item.title}`,
        at: evidenceSpot(item, i),
        style: {},
        content: <EvidenceContent item={item} number={i + 1} caseNumber={bundle.number} />,
        under: true,
        fixed: true,
      })
    })
    // Each warrant granted is filed in the case, on top of the pile.
    for (const objective of bundle.objectives) {
      const checkpoint = checkpoints[objective.id]
      if (checkpoint?.status !== 'granted') continue
      papers.push({
        id: `warrant-${objective.id}`,
        label: 'Search warrant',
        at: { x: 22, y: 44, ...SHEET, rotate: -2.2 },
        style: paperStyle(),
        content: <WarrantPaper bundle={bundle} objective={objective} checkpoint={checkpoint} />,
      })
    }
    // Once the case is over, how it was solved.
    if (onReadSolution) {
      papers.push({
        id: 'solution',
        label: 'How it was solved',
        at: { x: 74, y: 210, width: 372, height: 268, rotate: -1.8 },
        style: paperStyle(),
        content: <SolutionSlip bundle={bundle} onRead={onReadSolution} />,
      })
    }
  }
  return papers
}

type Position = { x: MotionValue<number>; y: MotionValue<number> }

/** Slide a paper to an offset from its starting spot, in folder units. */
function slideTo(pos: Position, to: Offset) {
  void animate(pos.x, to.x, { duration: HOMING, ease: 'easeOut' })
  void animate(pos.y, to.y, { duration: HOMING, ease: 'easeOut' })
}

/** Keeps a drag inside [min, max], but never forces a paper that already lies past an edge to jump. */
function clampMove(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, Math.min(min, 0)), Math.max(max, 0))
}

/**
 * The case's loose papers on the right half of the folder, and any warrant granted on top of them. Pressing one brings it to the front; dragging it
 * moves it to any free part of the desk (not onto the computer, ashtray, newspaper, pen, mug or notebook: dropped
 * there, it goes back to where it last lay free). By keyboard: Enter brings a paper up, the arrow keys move it.
 * With `home`, every paper slides back to where it started.
 */
function PaperPile({
  current,
  home,
  taken,
  onReadSolution,
}: {
  current: CurrentCase
  home: boolean
  taken: Box[]
  /** Set once the case is over: the solution is in the pile. */
  onReadSolution?: () => void
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const { checkpoints } = useInvestigation()
  const papers = papersFor(current, bundle, checkpoints, onReadSolution)
  const layer = useRef<HTMLDivElement>(null)
  /**
   * Bottom of the pile first: the small papers (the evidence list and the case card) start on top of the
   * briefing. Papers that arrive later go on top.
   */
  const [saved] = useState(() => readProgress(bundle?.id))
  const [placed, setOrder] = useState<PaperId[]>(
    saved.paperOrder ?? ['briefing', 'evidence', 'card'],
  )
  useSaveProgress(bundle?.id, 'paperOrder', placed)
  const onTopOf = (o: PaperId[]) => {
    const fresh = papers.filter((p) => !o.includes(p.id))
    return [
      ...fresh.filter((p) => p.under).map((p) => p.id),
      ...o,
      ...fresh.filter((p) => !p.under).map((p) => p.id),
    ]
  }
  const order = onTopOf(placed).filter((id) => papers.some((p) => p.id === id))
  /** Each paper's offset from its starting spot, in folder units. Set directly while dragging. */
  const [positions] = useState(() => new Map<PaperId, Position>())
  const positionOf = (id: PaperId): Position => {
    let pos = positions.get(id)
    if (!pos) {
      const at = saved.paperSpots?.[id]
      pos = { x: motionValue(at?.x ?? 0), y: motionValue(at?.y ?? 0) }
      positions.set(id, pos)
    }
    return pos
  }
  const caseId = bundle?.id
  /** Saves where a paper was put down. */
  const keepSpot = (id: PaperId, at: Offset) => {
    if (caseId)
      saveProgress(caseId, { paperSpots: { ...readProgress(caseId).paperSpots, [id]: at } })
  }
  const [dragging, setDragging] = useState<PaperId | null>(null)
  /** The paper being dragged is over a taken part of the desk: dropping it there sends it back. */
  const [blocked, setBlocked] = useState(false)
  const top = order.at(-1)
  const bringUp = (id: PaperId) =>
    setOrder((o) => {
      const all = onTopOf(o)
      return all.at(-1) === id ? all : [...all.filter((p) => p !== id), id]
    })

  // Shutting: every paper slides back to where it started, or inside the folder if it hangs out.
  // Opening again: those slide back out to where they started.
  const tuckKey = JSON.stringify(
    papers.flatMap((p) => {
      const tuck = tuckInside(p.at)
      return tuck ? [[p.id, tuck]] : []
    }),
  )
  const wasHome = useRef(home)
  useEffect(() => {
    const tucks = new Map(JSON.parse(tuckKey) as [PaperId, Offset][])
    if (home) {
      for (const [id, pos] of positions) slideTo(pos, tucks.get(id) ?? { x: 0, y: 0 })
      if (caseId && readProgress(caseId).paperSpots) saveProgress(caseId, { paperSpots: undefined })
    } else if (wasHome.current) {
      for (const id of tucks.keys()) {
        const pos = positions.get(id)
        if (pos) slideTo(pos, { x: 0, y: 0 })
      }
    }
    wasHome.current = home
  }, [home, positions, tuckKey, caseId])

  /**
   * How screen pixels map to this folder's units (the stage and the folder are scaled, the folder turned),
   * and whether a paper's screen box, moved by (dx, dy) pixels, would lie clear of the occupied desk.
   */
  const geometry = (el: HTMLElement) => {
    const page = layer.current
    const scene = el.closest<HTMLElement>('[data-case-file]')?.parentElement
    if (!page || !scene) return undefined
    const turn = ((LAYOUT.weeklyFolder.rotate ?? 0) * Math.PI) / 180
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    const scale =
      page.getBoundingClientRect().width /
      (page.offsetWidth * cos + page.offsetHeight * Math.abs(sin))
    const sceneBox = scene.getBoundingClientRect()
    const perUnit = sceneBox.width / SCENE.width
    const box = el.getBoundingClientRect()
    return {
      box,
      /** Screen pixels to folder units. */
      toLocal: (dx: number, dy: number): Offset => ({
        x: (dx * cos + dy * sin) / scale,
        y: (dy * cos - dx * sin) / scale,
      }),
      /** Folder units to screen pixels. */
      toScreen: (o: Offset): Offset => ({
        x: (o.x * cos - o.y * sin) * scale,
        y: (o.x * sin + o.y * cos) * scale,
      }),
      isFree: (dx: number, dy: number) => {
        const r = {
          x: (box.left + dx - sceneBox.left) / perUnit,
          y: (box.top + dy - sceneBox.top) / perUnit,
          width: box.width / perUnit,
          height: box.height / perUnit,
        }
        return ![...OCCUPIED, ...taken.map(bounds)].some((z) => overlaps(r, z))
      },
    }
  }

  const startDrag = (id: PaperId, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || home) return
    bringUp(id)
    // A button on the paper (turning a photo or bag over) is pressed, not dragged.
    if ((e.target as HTMLElement).closest('button')) return
    // Leave the briefing's scrollbar to scroll.
    const scroller = (e.target as HTMLElement).closest<HTMLElement>('[data-scroller]')
    if (scroller && scroller.scrollHeight > scroller.clientHeight) {
      if (e.clientX > scroller.getBoundingClientRect().right - 16) return
    }
    e.preventDefault()
    const el = e.currentTarget
    const g = geometry(el)
    if (!g) return
    const { box } = g
    const start = { x: e.clientX, y: e.clientY }
    const pos = positionOf(id)
    pos.x.stop()
    pos.y.stop()
    const from = { x: pos.x.get(), y: pos.y.get() }
    /** Where the paper last lay on free desk: it goes back there if dropped somewhere taken. */
    let lastFree = from
    let free = true
    let moved = false

    const move = (ev: PointerEvent) => {
      let dx = ev.clientX - start.x
      let dy = ev.clientY - start.y
      if (!moved && Math.hypot(dx, dy) < 4) return
      if (!moved) {
        moved = true
        setDragging(id)
      }
      // Keep the whole paper on the screen.
      dx = clampMove(dx, -box.left, window.innerWidth - box.right)
      dy = clampMove(dy, -box.top, window.innerHeight - box.bottom)
      const local = g.toLocal(dx, dy)
      const next = { x: from.x + local.x, y: from.y + local.y }
      free = g.isFree(dx, dy)
      if (free) lastFree = next
      setBlocked(!free)
      pos.x.set(next.x)
      pos.y.set(next.y)
    }
    const end = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
      setDragging(null)
      setBlocked(false)
      if (!free) slideTo(pos, lastFree)
      if (moved) keepSpot(id, lastFree)
    }
    el.setPointerCapture(e.pointerId)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }

  const onKey = (id: PaperId, e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return
    const step = e.shiftKey ? 60 : 20
    const moves: Record<string, Offset> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      bringUp(id)
    } else if (moves[e.key]) {
      e.preventDefault()
      bringUp(id)
      const m = moves[e.key]
      const g = geometry(e.currentTarget)
      const d = g?.toScreen(m)
      // Only onto free desk, and not off the screen.
      if (!g || !d) return
      const inside =
        g.box.left + d.x >= 0 &&
        g.box.top + d.y >= 0 &&
        g.box.right + d.x <= window.innerWidth &&
        g.box.bottom + d.y <= window.innerHeight
      if (!inside || !g.isFree(d.x, d.y)) return
      const pos = positionOf(id)
      const to = { x: pos.x.get() + m.x, y: pos.y.get() + m.y }
      slideTo(pos, to)
      keepSpot(id, to)
    }
  }

  return (
    <div ref={layer} className="absolute inset-0">
      {papers.map((paper) => {
        const onTop = paper.id === top
        const lifted = dragging === paper.id
        return (
          <motion.section
            key={paper.id}
            aria-label={`${paper.label}. Enter brings it to the front; the arrow keys move it.`}
            aria-roledescription="document"
            tabIndex={0}
            className={`absolute touch-none text-ink outline-offset-4 select-none focus-visible:outline-2 focus-visible:outline-[#e9d36b] ${lifted ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              ...paper.style,
              left: paper.at.x,
              top: paper.at.y,
              width: paper.at.width,
              height: paper.at.height,
              x: positionOf(paper.id).x,
              y: positionOf(paper.id).y,
              rotate: `${paper.at.rotate}deg`,
              zIndex: order.indexOf(paper.id) + 1,
              boxShadow: lifted
                ? '10px 18px 22px rgba(0,0,0,0.38)'
                : paper.fixed
                  ? undefined
                  : '3px 5px 10px rgba(0,0,0,0.3)',
            }}
            initial={false}
            animate={{ scale: lifted ? 1.02 : 1, opacity: lifted && blocked ? 0.6 : 1 }}
            transition={{ duration: 0.15 }}
            onPointerDown={(e) => startDrag(paper.id, e)}
            onKeyDown={(e) => onKey(paper.id, e)}
          >
            <div
              data-scroller={paper.fixed ? undefined : ''}
              className={`absolute inset-0 ${paper.fixed ? '' : onTop ? 'overflow-y-auto' : 'overflow-hidden'} [scrollbar-color:rgba(29,27,24,0.35)_transparent] [scrollbar-width:thin]`}
              inert={!onTop}
            >
              {paper.content}
            </div>
          </motion.section>
        )
      })}
    </div>
  )
}

function Briefing({ current, bundle }: { current: CurrentCase; bundle: CaseBundle | undefined }) {
  return (
    <article className="relative px-7 py-6 font-doc text-[12.5px] leading-[1.6] text-ink">
      <Letterhead />
      {bundle && (
        <div className="absolute top-[70px] right-6">
          <Stamp rotate={8} size={13}>
            Confidential
          </Stamp>
        </div>
      )}
      <div className="mt-4">
        <Label>Case briefing</Label>
        <h2 className="mt-0.5 text-[19px] leading-tight font-semibold">
          {bundle ? bundle.title : 'No case this week'}
        </h2>
      </div>
      {bundle ? (
        <>
          <Fields
            className="mt-3 border-y border-ink/20 py-2.5 text-[12px]"
            rows={[
              ['Case no.', caseLabel(bundle.number)],
              ['Date', longDate(bundle.date)],
              ['Classification', 'Confidential'],
              ['Assigned by', ASSIGNED_BY],
            ]}
          />
          <Label className="mt-4 mb-1.5 block">1 · Summary</Label>
          <div className="space-y-2.5 [&_strong]:mt-4 [&_strong]:block [&_strong]:border-l-2 [&_strong]:border-ink/60 [&_strong]:pl-3 [&_strong]:font-semibold">
            <Markdown>{bundle.briefing}</Markdown>
          </div>
        </>
      ) : (
        <p className="mt-3">
          {current.status === 'loading'
            ? 'The file is on its way up from records.'
            : 'Nothing has come across the desk this week. Check back on Monday, agent.'}
        </p>
      )}
    </article>
  )
}

/** The case's index card: ruled lines, a red rule under the heading. Text sits on the 24px ruling. */
function CaseCard({ bundle }: { bundle: CaseBundle }) {
  return (
    <div
      className="h-full px-7 py-6 font-doc text-[12.5px] leading-[24px] text-ink"
      style={{
        backgroundImage:
          'linear-gradient(transparent 70px, rgba(163,32,28,0.45) 70px 72px, transparent 72px), repeating-linear-gradient(transparent 0 23px, rgba(70,110,160,0.22) 23px 24px)',
        backgroundPosition: '0 0, 0 0',
      }}
    >
      <p>
        <Label>Bellmont Bureau of Investigation</Label>
      </p>
      <p className="flex items-baseline justify-between">
        <span className="text-[17px] font-semibold">{caseLabel(bundle.number)}</span>
        <Label>Case card</Label>
      </p>
      <p className="mt-[24px] italic">{bundle.tagline}</p>
      <Fields
        gap="gap-y-0"
        className="[&>*]:h-[24px]"
        rows={[
          ['Assigned by', ASSIGNED_BY],
          ['Opened', longDate(bundle.date)],
          [
            'Grade',
            <span key="grade" aria-label={`Difficulty ${bundle.difficulty} of 5`}>
              {'●'.repeat(bundle.difficulty) + '○'.repeat(5 - bundle.difficulty)}
            </span>,
          ],
        ]}
      />
    </div>
  )
}

/** The list of what is in the file, set out as a numbered schedule. */
function EvidenceList({ bundle }: { bundle: CaseBundle }) {
  return (
    <div className="px-7 py-6 font-doc text-[12.5px] text-ink">
      <div className="flex items-end justify-between border-b-[3px] border-double border-ink/60 pb-2">
        <div>
          <Label>Bellmont Bureau of Investigation</Label>
          <p className="text-[15px] font-semibold">Schedule of enclosures</p>
        </div>
        <p className="text-[11.5px] text-ink/70">{caseLabel(bundle.number)}</p>
      </div>
      <table className="mt-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-ink/30">
            <th className="w-10 py-1.5 font-normal">
              <Label>No.</Label>
            </th>
            <th className="py-1.5 font-normal">
              <Label>Item</Label>
            </th>
            <th className="w-16 py-1.5 font-normal">
              <Label>Form</Label>
            </th>
          </tr>
        </thead>
        <tbody>
          {bundle.evidence.map((item, i) => (
            <tr key={item.id} className="border-b border-ink/15">
              <td className="py-1.5 tabular-nums text-ink/70">{String(i + 1).padStart(2, '0')}</td>
              <td className="py-1.5">{item.title}</td>
              <td className="py-1.5 text-ink/70">{item.kind === 'image' ? 'Photo' : 'Bag'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
