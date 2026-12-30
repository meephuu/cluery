import { motion, useAnimate, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { caseLabel, type CurrentCase } from '../case/load'
import { BbiSeal } from './BbiSeal'
import { DeskObject } from './DeskObject'
import { FOLDER_ART, LAYOUT } from './layout'
import { PaperClip, Stamp } from './paper'
import { manilaStyle } from './textures'

const TAB_HEIGHT = 38

/**
 * Draws a folder at its art size and scales it up to fill its desk box, so the whole folder (text,
 * stamps, seal) grows together.
 */
function ScaledArt({
  art,
  box,
  children,
}: {
  art: { width: number; height: number }
  box: { width: number }
  children: React.ReactNode
}) {
  return (
    <div
      className="absolute top-0 left-0 origin-top-left"
      style={{ width: art.width, height: art.height, scale: box.width / art.width }}
    >
      {children}
    </div>
  )
}

/** How the stamp of a case that is over comes onto its cover. */
export interface ClosedCover {
  delay: number
  settled?: boolean
  unsolved?: boolean
}

/** The front of the weekly case folder. Used on the desk and as the cover of the open folder. */
export function FolderCover({
  current,
  closed,
  faceDown = false,
}: {
  current: CurrentCase
  /** Lying open. Safari would still show the tab then, back to front. */
  faceDown?: boolean
  /**
   * The case is over: CLOSED slams onto the cover (UNSOLVED if the player gave up), `delay` seconds after this
   * first shows. `settled`: it was stamped on an earlier visit and simply lies there.
   */
  closed?: ClosedCover
}) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const cold = current.status === 'ready' && current.kind === 'cold'
  return (
    <div className="absolute inset-0">
      {/* Tab */}
      <div
        className="absolute top-0 left-[222px] flex items-center px-5 font-typewriter text-[15px] tracking-[0.2em] text-ink/80"
        style={{
          ...manilaStyle(),
          height: TAB_HEIGHT + 6,
          width: 210,
          borderRadius: '10px 10px 0 0',
          visibility: faceDown ? 'hidden' : undefined,
        }}
      >
        {current.status === 'ready' && current.kind === 'archive'
          ? 'ARCHIVE CASE'
          : cold
            ? 'COLD CASE'
            : 'WEEKLY CASE'}
      </div>
      {/* Body */}
      <div
        className="absolute inset-x-0 bottom-0 overflow-hidden rounded-[4px] text-ink"
        style={{ ...manilaStyle(), top: TAB_HEIGHT }}
      >
        <div className="absolute inset-0 rounded-[4px] shadow-[inset_0_0_30px_rgba(90,60,20,0.35)]" />
        <BbiSeal
          size={190}
          className="absolute top-[200px] left-1/2 -translate-x-1/2 text-[#6b4a22]/45"
        />

        <div className="absolute inset-x-10 top-[430px] space-y-4 font-typed text-[19px]">
          {current.status === 'loading' && <p className="text-ink/60">Fetching the file…</p>}
          {current.status === 'none' && (
            <p className="text-ink/70">
              No case on file this week. There are others in the archive box, agent.
            </p>
          )}
          {bundle && (
            <>
              <FieldLine label="Title" value={bundle.title} />
              <FieldLine label="Ref" value={caseLabel(bundle.number)} />
              <FieldLine
                label="Grade"
                value={'●'.repeat(bundle.difficulty) + '○'.repeat(5 - bundle.difficulty)}
              />
            </>
          )}
        </div>

        <div className="absolute right-10 bottom-10">
          {current.status === 'none' ? (
            <Stamp rotate={-12} size={30}>
              No case
            </Stamp>
          ) : (
            <span className="relative inline-block">
              <Stamp rotate={-12} size={30}>
                {cold ? 'Status: Reopened' : 'Status: Open'}
              </Stamp>
              {closed && <StruckOut {...closed} />}
            </span>
          )}
        </div>

        {closed && <ClosedStamp {...closed} />}
      </div>
    </div>
  )
}

/** CLOSED or UNSOLVED, stamped in the cover's top right corner: it lands big and fast, then sits. */
function ClosedStamp({ delay, settled, unsolved }: ClosedCover) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      data-testid="closed-stamp"
      className="pointer-events-none absolute top-[38px] right-[70px]"
      initial={settled ? false : reduce ? { opacity: 0 } : { opacity: 0, scale: 2.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={
        reduce
          ? { delay, duration: 0.15 }
          : { delay, type: 'spring', stiffness: 900, damping: 32, mass: 0.9 }
      }
    >
      <Stamp rotate={8} size={46}>
        {unsolved ? 'Unsolved' : 'Closed'}
      </Stamp>
    </motion.div>
  )
}

/** The clerk's ruled line through STATUS: OPEN, in pen ink, drawn as the case closes. */
function StruckOut({ delay, settled }: ClosedCover) {
  return (
    <motion.span
      aria-hidden
      className="absolute top-1/2 -right-3 -left-3 -mt-[3px] h-[7px] origin-center rounded-full"
      style={{ rotate: '-12deg', backgroundColor: 'rgba(31, 42, 77, 0.85)' }}
      initial={settled ? false : { scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ delay: delay + 0.25, duration: 0.25, ease: 'easeOut' }}
    />
  )
}

function FieldLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b border-ink/35 pb-1">
      <span className="text-[13px] tracking-[0.2em] text-ink/60 uppercase">{label}</span>
      <span className="truncate">{value}</span>
    </div>
  )
}

/** The case folder lying on the desk: this week's case, a Cold Case, or one the player took out of the archive. */
export function WeeklyFolder({
  current,
  onOpen,
  hidden,
  arriving = false,
  ref,
}: {
  current: CurrentCase
  /** Just taken out of the archive box: it slides from there onto its place. */
  arriving?: boolean
  onOpen: () => void
  hidden: boolean
  ref?: React.Ref<HTMLButtonElement>
}) {
  const box = LAYOUT.weeklyFolder
  const kind =
    current.status !== 'ready'
      ? 'Weekly'
      : { weekly: 'Weekly', draft: 'Weekly', cold: 'Cold', archive: 'Archive' }[current.kind]
  const tag =
    current.status === 'ready' ? `${kind} ${caseLabel(current.bundle.number)}` : `${kind} Case`
  const reduce = useReducedMotion()
  const folder = (
    <DeskObject
      ref={ref}
      box={box}
      label={`Open the ${kind.toLowerCase()} case folder${current.status === 'ready' ? `: ${current.bundle.title}` : ''}`}
      tag={tag}
      tagAt={{ x: box.width - 150, y: box.height - 24 }}
      onActivate={onOpen}
      className={hidden ? 'invisible' : undefined}
    >
      <ScaledArt art={FOLDER_ART.weekly} box={box}>
        <FolderCover current={current} />
        <PaperClip style={{ right: 60, top: 30 }} />
      </ScaledArt>
    </DeskObject>
  )
  return (
    <motion.div
      initial={arriving && !reduce ? { x: -150, y: -200, rotate: -6, opacity: 0 } : false}
      animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {folder}
    </motion.div>
  )
}

/** Story Mode: sealed until it ships. Clicking it gets a jiggle and a note from the chief. */
export function StoryFolder() {
  const box = LAYOUT.storyFolder
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate()
  const [noteOpen, setNoteOpen] = useState(false)

  const knock = () => {
    if (!reduce) void animate(scope.current, { x: [0, -8, 7, -5, 3, 0] }, { duration: 0.45 })
    setNoteOpen(true)
    window.setTimeout(() => setNoteOpen(false), 2800)
  }

  return (
    <>
      <DeskObject
        box={box}
        label="Story Mode folder: sealed for now"
        tag="Story Mode · sealed"
        tagAt={{ x: 10, y: box.height - 20 }}
        onActivate={knock}
      >
        <div ref={scope} className="absolute inset-0">
          <ScaledArt art={FOLDER_ART.story} box={box}>
            <div
              className="absolute top-0 right-24 flex items-center px-5 font-typewriter text-[14px] tracking-[0.2em] text-ink/70"
              style={{
                height: TAB_HEIGHT + 6,
                width: 180,
                background: '#8f9a86',
                borderRadius: '10px 10px 0 0',
              }}
            >
              STORY
            </div>
            <div
              className="absolute inset-x-0 bottom-0 overflow-hidden rounded-[4px]"
              style={{
                top: TAB_HEIGHT,
                ...manilaStyle(),
                backgroundColor: '#8f9a86',
                boxShadow: 'inset 0 0 40px rgba(20,30,20,0.4)',
              }}
            >
              {/* Only the left ~200 units show past the weekly folder. */}
              <p
                className="absolute top-[300px] left-[52px] origin-left -rotate-90 font-stamp text-[40px] tracking-[0.15em] whitespace-nowrap text-[#2b3326]/75"
                style={{ translate: '0 0' }}
              >
                STORY MODE
              </p>
              {/* Red tape across the corner, with the seal stamp. */}
              <div
                className="absolute top-[110px] -left-[60px] h-[46px] w-[420px] -rotate-[32deg] bg-[#9d2a22]/90 shadow-[0_3px_6px_rgba(0,0,0,0.35)]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent 0 18px, rgba(0,0,0,0.08) 18px 20px)',
                }}
              />
              <div className="absolute top-[470px] left-[40px]">
                <Stamp rotate={-18} size={30}>
                  Sealed
                </Stamp>
              </div>
            </div>
          </ScaledArt>
        </div>
      </DeskObject>
      <motion.p
        role="status"
        className="pointer-events-none absolute z-10 w-[230px] px-4 py-3 font-hand text-[30px] leading-tight text-ink"
        style={{
          left: 60,
          top: 560,
          background: '#e9d36b',
          boxShadow: '4px 6px 10px rgba(0,0,0,0.45)',
          rotate: -4,
        }}
        initial={false}
        animate={{ opacity: noteOpen ? 1 : 0, y: noteOpen ? 0 : 10 }}
        transition={{ duration: reduce ? 0 : 0.25 }}
      >
        {noteOpen ? (
          <>
            Not yet, agent.
            <br />
            <span className="text-[20px]">— D. Vane</span>
          </>
        ) : null}
      </motion.p>
    </>
  )
}
