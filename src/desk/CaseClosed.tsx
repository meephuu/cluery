import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { caseLabel } from '../case/load'
import type { CaseBundle } from '../case/types'
import { useInvestigation } from '../investigation/investigation'
import { ReadSolution } from './Solution'
import { formatDuration, openAndClose } from './closing'
import { Fields, Label, Letterhead } from './forms'
import { SCENE, SHEET_HELD, type Box } from './layout'
import { RoundStamp } from './paper'
import { paperStyle } from './textures'

/** Where the memo lands, in scene units: on top of the shut case folder on the left. */
const MEMO_BOX: Box = { x: 222, y: 96, ...SHEET_HELD }

/** The chief's pencil-black ink. */
const CHIEF_INK = '#26221d'

/**
 * The result of a case: a memo from the Bureau Chief that slides onto the desk once the folder is shut and
 * stamped. It says the case is closed, or that it went down as unsolved, and records how the investigation went:
 * when the file was opened and closed, the time on the case and the queries run. From it the player goes on to
 * the solution.
 */
export function CaseClosed({
  bundle,
  openedAt,
  closedAt,
  playedMs,
  unsolved = false,
  onReadSolution,
  seen,
}: {
  bundle: CaseBundle
  /** When the player opened the case file, in ms since the epoch. */
  openedAt: number | undefined
  /** When the chief accepted the report, or the player gave up. */
  closedAt: number | undefined
  /** Time spent on the case with the game in view: breaks don't count. */
  playedMs: number | undefined
  /** The player gave up on it. */
  unsolved?: boolean
  onReadSolution: () => void
  /** The part of the scene the window shows, in scene units: the memo slides in from past its corner. */
  seen: { width: number; height: number }
}) {
  const reduce = useReducedMotion()
  const { queriesRun, hintsRead } = useInvestigation()
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => sheet.current?.focus({ preventScroll: true }), [])

  const [opened, closed] =
    openedAt !== undefined && closedAt !== undefined ? openAndClose(openedAt, closedAt) : ['—', '—']
  const edge = { x: (seen.width - SCENE.width) / 2, y: (seen.height - SCENE.height) / 2 }
  const away = {
    x: -(MEMO_BOX.x + MEMO_BOX.width + edge.x + 120),
    y: -(MEMO_BOX.y + MEMO_BOX.height + edge.y + 120),
    rotate: -14,
  }

  return (
    <motion.div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-closed-title"
      tabIndex={-1}
      className="absolute text-ink shadow-[22px_30px_40px_rgba(6,3,1,0.6)] outline-none"
      style={{
        left: MEMO_BOX.x,
        top: MEMO_BOX.y,
        width: MEMO_BOX.width,
        height: MEMO_BOX.height,
        ...paperStyle(),
      }}
      initial={reduce ? { opacity: 0 } : away}
      animate={{
        x: 0,
        y: 0,
        rotate: 1.2,
        opacity: 1,
        transition: reduce ? { duration: 0.15 } : { duration: 0.6, ease: [0.2, 0.7, 0.2, 1] },
      }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { ...away, transition: { duration: 0.4, ease: [0.5, 0, 0.8, 0.3] } }
      }
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative flex h-full flex-col px-9 py-7 font-doc text-[12.5px] leading-[1.6]">
        <Letterhead />
        <div className="mt-4 flex items-end justify-between">
          <div>
            <Label>Memorandum · {unsolved ? 'Case unsolved' : 'Case closed'}</Label>
            <h2 id="case-closed-title" className="mt-0.5 text-[19px] leading-tight font-semibold">
              {unsolved ? 'Case unsolved' : 'Case closed'}
            </h2>
          </div>
          <p className="text-[11.5px] text-ink/70">{caseLabel(bundle.number)}</p>
        </div>
        <div className="mt-5 space-y-3 font-typed text-[14px] leading-[1.55]">
          <p>Agent,</p>
          {unsolved ? (
            <>
              <p>
                Some of them get away. I’ve put {bundle.title} down as unsolved and it goes to the
                archive.
              </p>
              <p>
                Read how it was done while it’s fresh. If you want another go at it, open the file
                and start over.
              </p>
            </>
          ) : (
            <>
              <p>
                Your report holds up and I’ve signed it off. The file on {bundle.title} is closed
                and goes down to the archive.
              </p>
              <p>
                There will be another file on your desk on Monday. Until then, there are more in the
                archive box.
              </p>
            </>
          )}
        </div>
        <ReadSolution className="mt-5 self-start" onClick={onReadSolution} />

        <Label className="mt-6 block">Record of the investigation</Label>
        <Fields
          className="mt-1.5 grid-cols-[160px_1fr]! border-t border-ink/20 pt-2 text-[14px]"
          gap="gap-y-1.5"
          rows={[
            ['File opened', opened],
            ['File closed', closed],
            ['Time on the case', playedMs === undefined ? '—' : formatDuration(playedMs)],
            ['Queries run', String(queriesRun)],
            ['Hints read', `${hintsRead} of ${bundle.hints.length}`],
          ]}
        />

        <div className="relative mt-auto flex items-end justify-between pt-6">
          <p
            className="m-0 font-hand text-[34px] leading-none"
            style={{ color: CHIEF_INK, rotate: '-3deg' }}
          >
            D. Vane
          </p>
          <span aria-hidden className="absolute right-1 -bottom-3">
            <RoundStamp rotate={-9} size={104}>
              {unsolved ? 'Unsolved' : 'Closed'}
            </RoundStamp>
          </span>
        </div>
      </div>
    </motion.div>
  )
}
