import {
  animate,
  motion,
  motionValue,
  useIsPresent,
  type MotionValue,
  type Variants,
} from 'motion/react'
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { caseLabel, type CurrentCase } from '../case/load'
import type { CaseBundle } from '../case/types'
import { BbiSeal } from './BbiSeal'
import { FolderCover } from './folders'
import { bounds, FOLDER_ART, LAYOUT, OCCUPIED, overlaps, SCENE, type Box } from './layout'
import { Stamp } from './paper'
import { manilaStyle, paperStyle } from './textures'

const TAB_HEIGHT = 38
const ART = FOLDER_ART.daily

/**
 * Where the open folder lies: exactly where the folder lay on the desk. `from` is the folder's measured
 * on-screen bounding box (the desk is tilted and the folder turned), so undo the turn to get its size.
 */
function placeOver(from: Box): CSSProperties {
  const turn = ((LAYOUT.dailyFolder.rotate ?? 0) * Math.PI) / 180
  const scale =
    from.width / (ART.width * Math.cos(Math.abs(turn)) + ART.height * Math.sin(Math.abs(turn)))
  return {
    position: 'absolute',
    left: from.x + from.width / 2 - ART.width / 2,
    top: from.y + from.height / 2 - ART.height / 2,
    width: ART.width,
    height: ART.height,
    scale,
    rotate: `${LAYOUT.dailyFolder.rotate ?? 0}deg`,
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
 * The daily case folder, opened where it lies on the desk: the cover swings over to the left (empty
 * inside) and three loose papers lie on the right half. The player can bring any of them to the front
 * and drag them to free desk. Once opened it stays open: opening it is how a case starts. (The
 * closing animation, papers sliding home before the cover shuts, still runs if it is ever unmounted.)
 */
export function OpenCaseFolder({
  current,
  from,
  taken = [],
}: {
  current: CurrentCase
  from: Box
  /** More of the desk the papers may not be dropped on, such as wherever the notebook lies now. */
  taken?: Box[]
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const present = useIsPresent()
  /** The cover has finished opening: the papers may now be dragged over it. */
  const [coverOpen, setCoverOpen] = useState(false)
  /** Closing: the papers are back in the folder, so the cover can shut over them. */
  const [homed, setHomed] = useState(false)
  const region = useRef<HTMLDivElement>(null)

  // The desk folder that was clicked is gone, so keyboard focus moves into the open file.
  useEffect(() => region.current?.focus({ preventScroll: true }), [])

  useEffect(() => {
    if (present) return
    const t = window.setTimeout(() => setHomed(true), HOMING * 1000)
    return () => window.clearTimeout(t)
  }, [present])

  return (
    <motion.div
      ref={region}
      role="region"
      tabIndex={-1}
      className="outline-none"
      data-case-file
      aria-label={bundle ? `Case file: ${bundle.title}` : 'Daily case file'}
      style={placeOver(from)}
      variants={stay}
      initial="closed"
      animate="open"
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
      >
        <PaperPile current={current} home={!present} taken={taken} />
      </div>

      {/* The cover, hinged on its left edge. Front: the folder cover. Back: plain manila. */}
      <motion.div
        className="absolute inset-0"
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
          <FolderCover current={current} />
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
    </motion.div>
  )
}

type PaperId = 'briefing' | 'card' | 'evidence'
type Offset = { x: number; y: number }

interface Paper {
  id: PaperId
  label: string
  /** Where it lies when the folder opens, in folder units: off from the others, as real papers do. */
  at: { x: number; y: number; width: number; height: number; rotate: number }
  style: CSSProperties
  content: ReactNode
}

function papersFor(current: CurrentCase, bundle: CaseBundle | undefined): Paper[] {
  const papers: Paper[] = [
    {
      id: 'briefing',
      label: 'Briefing',
      at: { x: 22, y: 26, width: 446, height: 640, rotate: 0.5 },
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
  }
  return papers
}

type Position = { x: MotionValue<number>; y: MotionValue<number> }

const PAPER_IDS: PaperId[] = ['briefing', 'card', 'evidence']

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
 * Three loose papers on the right half of the folder. Pressing one brings it to the front; dragging it
 * moves it to any free part of the desk (not onto the computer, ashtray, newspaper, pen, mug or notebook: dropped
 * there, it goes back to where it last lay free). By keyboard: Enter brings a paper up, the arrow keys move it.
 * With `home`, every paper slides back to where it started.
 */
function PaperPile({
  current,
  home,
  taken,
}: {
  current: CurrentCase
  home: boolean
  taken: Box[]
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const papers = papersFor(current, bundle)
  const layer = useRef<HTMLDivElement>(null)
  /** Bottom of the pile first: the briefing starts on top. */
  const [order, setOrder] = useState<PaperId[]>(['evidence', 'card', 'briefing'])
  /** Each paper's offset from its starting spot, in folder units. Set directly while dragging. */
  const [positions] = useState(
    () =>
      Object.fromEntries(
        PAPER_IDS.map((id) => [id, { x: motionValue(0), y: motionValue(0) }]),
      ) as Record<PaperId, Position>,
  )
  const [dragging, setDragging] = useState<PaperId | null>(null)
  /** The paper being dragged is over a taken part of the desk: dropping it there sends it back. */
  const [blocked, setBlocked] = useState(false)
  const top = order.at(-1)
  const bringUp = (id: PaperId) =>
    setOrder((o) => (o.at(-1) === id ? o : [...o.filter((p) => p !== id), id]))

  useEffect(() => {
    if (home) for (const id of PAPER_IDS) slideTo(positions[id], { x: 0, y: 0 })
  }, [home, positions])

  /**
   * How screen pixels map to this folder's units (the stage and the folder are scaled, the folder turned),
   * and whether a paper's screen box, moved by (dx, dy) pixels, would lie clear of the occupied desk.
   */
  const geometry = (el: HTMLElement) => {
    const page = layer.current
    const scene = el.closest<HTMLElement>('[data-case-file]')?.parentElement
    if (!page || !scene) return undefined
    const turn = ((LAYOUT.dailyFolder.rotate ?? 0) * Math.PI) / 180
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
    const pos = positions[id]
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
      const pos = positions[id]
      slideTo(pos, { x: pos.x.get() + m.x, y: pos.y.get() + m.y })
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
              x: positions[paper.id].x,
              y: positions[paper.id].y,
              rotate: `${paper.at.rotate}deg`,
              zIndex: order.indexOf(paper.id) + 1,
              boxShadow: lifted
                ? '10px 18px 22px rgba(0,0,0,0.38)'
                : '3px 5px 10px rgba(0,0,0,0.3)',
            }}
            initial={false}
            animate={{ scale: lifted ? 1.02 : 1, opacity: lifted && blocked ? 0.6 : 1 }}
            transition={{ duration: 0.15 }}
            onPointerDown={(e) => startDrag(paper.id, e)}
            onKeyDown={(e) => onKey(paper.id, e)}
          >
            <div
              data-scroller
              className={`absolute inset-0 ${onTop ? 'overflow-y-auto' : 'overflow-hidden'} [scrollbar-color:rgba(29,27,24,0.35)_transparent] [scrollbar-width:thin]`}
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

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** `2027-01-04` as `4 January 2027`; drafts have no date yet. */
function longDate(date: string | null): string {
  if (!date) return 'Undated'
  const [y, m, d] = date.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

const ASSIGNED_BY = 'Bureau Chief D. Vane'

/** The bureau's letterhead: seal, name and office over a double rule. */
function Letterhead() {
  return (
    <div className="flex items-center gap-3 border-b-[3px] border-double border-ink/60 pb-3">
      <BbiSeal size={42} className="shrink-0 text-ink/75" />
      <div className="leading-tight">
        <p className="text-[11.5px] font-semibold tracking-[0.16em] uppercase">
          Bellmont Bureau of Investigation
        </p>
        <p className="mt-0.5 text-[10.5px] tracking-[0.06em] text-ink/60">
          Ashbury Office · Major Crimes Division
        </p>
      </div>
    </div>
  )
}

/** Small caps label, as on a printed form. */
function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`text-[10px] font-semibold tracking-[0.16em] text-ink/55 uppercase ${className}`}
    >
      {children}
    </span>
  )
}

/** A form's field block: labels in one column, values aligned in the next. */
function Fields({
  rows,
  className = '',
  gap = 'gap-y-1',
}: {
  rows: [string, ReactNode][]
  className?: string
  /** Row spacing; the index card sets none so rows sit on its ruling. */
  gap?: string
}) {
  return (
    <dl className={`grid grid-cols-[124px_1fr] items-baseline ${gap} ${className}`}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>
            <Label>{label}</Label>
          </dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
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
          {bundle ? bundle.title : 'No case today'}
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
            : 'Nothing has come across the desk today. Check back tomorrow, agent.'}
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
              <td className="py-1.5 text-ink/70">{item.kind === 'image' ? 'Photo' : 'Paper'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
