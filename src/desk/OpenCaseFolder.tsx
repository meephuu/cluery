import { motion, type Variants } from 'motion/react'
import { useMemo } from 'react'
import Markdown from 'react-markdown'
import { caseLabel, type CurrentCase } from '../case/load'
import { FolderCover } from './folders'
import { LAYOUT, OPEN_FOLDER, place, type Box } from './layout'
import { PaperClip, Stamp } from './paper'
import { manilaStyle, paperStyle } from './textures'

const TAB_HEIGHT = 38

/**
 * Slide from where the folder lay on the desk to the middle, as the right half of an open book.
 * `from` is the folder's on-screen box (the desk is tilted, so it is measured, not taken from LAYOUT).
 */
function slideFrom(from: Box): Variants {
  return {
    closed: {
      x: from.x + from.width / 2 - (OPEN_FOLDER.x + OPEN_FOLDER.width / 2),
      y: from.y + from.height / 2 - (OPEN_FOLDER.y + OPEN_FOLDER.height / 2),
      scaleX: from.width / OPEN_FOLDER.width,
      scaleY: from.height / OPEN_FOLDER.height,
      rotate: LAYOUT.dailyFolder.rotate,
      transition: { delay: 0.32, duration: 0.42, ease: [0.4, 0, 0.2, 1] },
    },
    open: {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotate: 0,
      transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] },
    },
  }
}

/** Then the cover swings open on its spine (and closes first on the way back). */
const flip: Variants = {
  closed: { rotateY: 0, transition: { duration: 0.34, ease: 'easeIn' } },
  open: { rotateY: -180, transition: { delay: 0.38, duration: 0.6, ease: [0.3, 0.1, 0.2, 1] } },
}

/** The daily case folder, open in the middle of the desk: case notes on the left, briefing on the right. */
export function OpenCaseFolder({ current, from }: { current: CurrentCase; from: Box }) {
  const slide = useMemo(() => slideFrom(from), [from])
  const bundle = current.status === 'ready' ? current.bundle : undefined

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={bundle ? `Case file: ${bundle.title}` : 'Daily case file'}
      className="absolute"
      style={{ ...place(OPEN_FOLDER), perspective: 2400, transformOrigin: 'center' }}
      variants={slide}
      initial="closed"
      animate="open"
      exit="closed"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Right page: the back of the folder, with the briefing clipped in. */}
      <div
        className="absolute inset-x-0 bottom-0 rounded-[4px] shadow-[18px_26px_30px_rgba(6,3,1,0.55)]"
        style={{ ...manilaStyle('inside'), top: TAB_HEIGHT }}
      >
        <article
          className="absolute inset-x-7 top-7 bottom-8 overflow-y-auto px-9 py-8 font-typed text-[16.5px] leading-[1.5] [scrollbar-color:rgba(29,27,24,0.35)_transparent] [scrollbar-width:thin] text-ink shadow-[3px_5px_10px_rgba(0,0,0,0.3)]"
          style={{ ...paperStyle(), rotate: '0.6deg' }}
        >
          <header className="mb-4 flex items-start justify-between gap-4">
            <div>
              <p className="font-typewriter text-[14px] tracking-[0.25em] text-ink/60 uppercase">
                Briefing
              </p>
              <h2 className="mt-1 font-typewriter text-[26px] leading-tight">
                {bundle ? bundle.title : 'No case today'}
              </h2>
            </div>
            {bundle && (
              <Stamp rotate={8} size={18}>
                Confidential
              </Stamp>
            )}
          </header>
          {bundle ? (
            <div className="space-y-4 [&_strong]:font-bold">
              <Markdown>{bundle.briefing}</Markdown>
            </div>
          ) : (
            <p>
              {current.status === 'loading'
                ? 'The file is on its way up from records.'
                : 'Nothing has come across the desk today. Check back tomorrow, agent.'}
            </p>
          )}
        </article>
        <PaperClip style={{ right: 70, top: 4 }} />
      </div>

      {/* The cover, hinged on its left edge. Front: the folder cover. Back: the inside, case notes. */}
      <motion.div
        className="absolute inset-0"
        style={{ transformOrigin: 'left center', transformStyle: 'preserve-3d' }}
        variants={flip}
      >
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
          <FolderCover current={current} />
        </div>
        <div
          className="absolute inset-x-0 bottom-0 rounded-[4px] text-ink shadow-[-12px_20px_26px_rgba(6,3,1,0.45)]"
          style={{
            ...manilaStyle('inside'),
            top: TAB_HEIGHT,
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          <InsideCover current={current} />
        </div>
      </motion.div>
    </motion.div>
  )
}

/** The inside of the cover: the case's index card and the evidence list. */
function InsideCover({ current }: { current: CurrentCase }) {
  const bundle = current.status === 'ready' ? current.bundle : undefined
  return (
    <div className="absolute inset-0 p-9">
      <div
        className="px-8 py-7 font-typed text-[17px] leading-relaxed shadow-[3px_5px_10px_rgba(0,0,0,0.3)]"
        style={{ ...paperStyle(), rotate: '-1.2deg' }}
      >
        <p className="font-typewriter text-[14px] tracking-[0.25em] text-ink/60 uppercase">
          Bellmont Bureau of Investigation
        </p>
        <p className="mt-1 font-typewriter text-[22px]">
          {bundle ? caseLabel(bundle.number) : 'Daily case'}
        </p>
        {bundle && (
          <>
            <p className="mt-4 italic">{bundle.tagline}</p>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[15px]">
              <dt className="text-ink/60 uppercase">Assigned by</dt>
              <dd>Bureau Chief D. Vane</dd>
              <dt className="text-ink/60 uppercase">Grade</dt>
              <dd aria-label={`Difficulty ${bundle.difficulty} of 5`}>
                {'●'.repeat(bundle.difficulty) + '○'.repeat(5 - bundle.difficulty)}
              </dd>
            </dl>
          </>
        )}
      </div>

      {bundle && bundle.evidence.length > 0 && (
        <div
          className="mt-8 ml-6 w-[400px] px-7 py-6 font-typed text-[16px] shadow-[3px_5px_10px_rgba(0,0,0,0.3)]"
          style={{ backgroundColor: '#f4efe2', rotate: '1.5deg' }}
        >
          <p className="mb-3 font-typewriter text-[14px] tracking-[0.25em] text-ink/60 uppercase">
            Evidence enclosed
          </p>
          <ol className="list-inside list-decimal space-y-1">
            {bundle.evidence.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
