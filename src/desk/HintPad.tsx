import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useInvestigation } from '../investigation/investigation'
import { LAYOUT, SCENE, type Box } from './layout'
import { HintPage, PadArt } from './Notebook'

const PAD = LAYOUT.notebook

/** How much bigger than on the desk the pad is when held up. */
const HELD = 2.3
const PAD_BOX: Box = {
  x: (SCENE.width - PAD.width * HELD) / 2,
  y: (SCENE.height - PAD.height * HELD) / 2 - 6,
  width: PAD.width * HELD,
  height: PAD.height * HELD,
}

const BUTTON =
  'cursor-pointer rounded-[2px] border-0 bg-transparent px-1.5 py-1 font-typewriter text-[7.5px] text-ink/65 outline-none hover:text-ink focus-visible:text-ink focus-visible:ring-2 focus-visible:ring-amber-500/60'

/**
 * The hint pad held up: one handwritten hint to a page. Picking it up reads the first hint, or goes back to
 * the last one read; turning the page reads the next. Once the case is solved (`solved`) the rest can be read
 * without counting.
 */
export function HintPad({
  from,
  ready,
  solved,
}: {
  /** Where the pad lies on the desk: it is picked up from there, and put back. */
  from: Box
  /** The case file is open. Until then there is nothing to give hints on. */
  ready: boolean
  solved: boolean
}) {
  const reduce = useReducedMotion()
  const { bundle, hintsRead, readHint } = useInvestigation()
  const hints = ready ? (bundle?.hints ?? []) : []
  /** The page up, from 0, and which way it was turned to. */
  const [{ page, back }, turn] = useState({ page: Math.max(0, hintsRead - 1), back: false })
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => sheet.current?.focus({ preventScroll: true }), [])
  const reading = page < hints.length
  useEffect(() => {
    if (reading && !solved) readHint(page + 1)
  }, [reading, solved, page, readHint])

  const onDesk = {
    x: from.x + from.width / 2 - (PAD_BOX.x + PAD_BOX.width / 2),
    y: from.y + from.height / 2 - (PAD_BOX.y + PAD_BOX.height / 2),
    scale: 1 / HELD,
    rotate: from.rotate ?? 0,
  }
  const flipped = { rotateX: 95, opacity: 0 }
  const flip = { duration: reduce ? 0 : 0.38, ease: [0.4, 0, 0.3, 1] as const }

  return (
    <motion.div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-label="Hints"
      tabIndex={-1}
      className="absolute text-ink outline-none"
      style={{
        left: PAD_BOX.x,
        top: PAD_BOX.y,
        width: PAD_BOX.width,
        height: PAD_BOX.height,
        filter: 'drop-shadow(18px 26px 26px rgba(6,3,1,0.55))',
      }}
      initial={reduce ? { opacity: 0 } : onDesk}
      animate={{ x: 0, y: 0, scale: 1, rotate: -1.5, opacity: 1 }}
      exit={reduce ? { opacity: 0 } : onDesk}
      transition={reduce ? { duration: 0.15 } : { duration: 0.42, ease: [0.3, 0.1, 0.2, 1] }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: PAD.width, height: PAD.height, scale: HELD }}
      >
        <PadArt>
          <AnimatePresence initial={false} custom={back}>
            <motion.div
              key={page}
              className="absolute inset-0"
              style={{ transformOrigin: 'center top', transformPerspective: 700 }}
              custom={back}
              variants={{
                // A page turned back comes down over the one that was up; otherwise the one up lifts away.
                in: (b: boolean) => (b ? { ...flipped, zIndex: 1 } : { zIndex: 0 }),
                up: { rotateX: 0, opacity: 1 },
                out: (b: boolean) => (b ? { zIndex: 0 } : { ...flipped, zIndex: 1 }),
              }}
              initial="in"
              animate="up"
              exit="out"
              transition={flip}
            >
              {reading ? (
                <HintPage number={page + 1} of={hints.length} text={hints[page]!} />
              ) : (
                <HintPage text={ready ? 'No hints for this case.' : 'Open the case file first.'} />
              )}
            </motion.div>
          </AnimatePresence>
        </PadArt>
        {reading && (
          <div className="absolute inset-x-2 bottom-1.5 flex items-center justify-between pr-6">
            {page > 0 ? (
              <button
                type="button"
                className={BUTTON}
                onClick={() => turn({ page: page - 1, back: true })}
              >
                ‹ hint {page}
              </button>
            ) : (
              <span />
            )}
            {page + 1 < hints.length ? (
              <button
                type="button"
                className={BUTTON}
                onClick={() => turn({ page: page + 1, back: false })}
              >
                hint {page + 2} ›
              </button>
            ) : (
              <span className="px-1.5 py-1 font-typewriter text-[7.5px] text-ink/45">
                last hint
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}
