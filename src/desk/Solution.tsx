// How the case was solved: what the player reads once it is over, solved or given up on. A slip in the case
// file and the chief's memo both lead to it.
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { caseLabel, loadSolution } from '../case/load'
import type { CaseBundle, CaseSolution, SolutionNote, SolutionStep } from '../case/types'
import { useInvestigation } from '../investigation/investigation'
import { Label, Letterhead } from './forms'
import { SCENE, type Box } from './layout'
import { paperStyle } from './textures'

/** Blue-black ink, for the answers and the notes on the queries. In print, not handwriting: it is there to be read. */
const INK = '#1f2a4d'

/**
 * The sheets of the solution, in scene units. A question takes two, side by side; the one with the query is wide
 * enough for a condition on two times to stay on its line. The story takes one.
 */
const PAGE = { why: 540, query: 690, story: 720, height: 772 }
const TOP = 68

/** The button that leads to the solution, on the chief's memo and on the slip in the case file. */
export function ReadSolution({
  onClick,
  className = '',
}: {
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer rounded-[3px] border-[1.5px] border-ink/50 bg-transparent px-3.5 py-1.5 font-typewriter text-[15px] text-ink outline-none hover:border-ink hover:bg-ink/5 focus-visible:ring-4 focus-visible:ring-[#b98a2f]/60 ${className}`}
    >
      Read how it was solved
    </button>
  )
}

/** The slip in the case file: what the solution answers, and the way into it. No answers on it. */
export function SolutionSlip({ bundle, onRead }: { bundle: CaseBundle; onRead: () => void }) {
  return (
    <div className="flex h-full flex-col px-7 py-6 font-doc text-[12.5px] leading-[1.5] text-ink">
      <div className="flex items-end justify-between border-b-[3px] border-double border-ink/60 pb-2">
        <div>
          <Label>Bellmont Bureau of Investigation</Label>
          <p className="text-[15px] font-semibold">How it was solved</p>
        </div>
        <p className="text-[11.5px] text-ink/70">{caseLabel(bundle.number)}</p>
      </div>
      <ol className="mt-2.5 list-decimal space-y-1 pl-5">
        {bundle.objectives.map((o) => (
          <li key={o.id}>{o.prompt}</li>
        ))}
      </ol>
      <ReadSolution className="mt-auto self-start" onClick={onRead} />
    </div>
  )
}

type Loaded = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; it: CaseSolution }

/**
 * The solution held up: a spread for each of the case's questions, the reasoning on the left and the query with
 * its notes on the right, then the whole story. The arrow keys turn the pages.
 */
export function SolutionHeld({
  bundle,
  seen,
}: {
  bundle: CaseBundle
  /** The part of the scene the window shows, in scene units: the papers slide in from past its edge. */
  seen: { width: number; height: number }
}) {
  const reduce = useReducedMotion()
  const { foundBy } = useInvestigation()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [page, setPage] = useState(0)
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => dialog.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    let live = true
    loadSolution(bundle.id)
      .then((it) => live && setLoaded({ status: 'ready', it }))
      .catch(() => live && setLoaded({ status: 'failed' }))
    return () => {
      live = false
    }
  }, [bundle.id])

  const steps = loaded.status === 'ready' ? loaded.it.steps : []
  const pages = steps.length + 1
  const step = steps[page] as SolutionStep | undefined
  const turn = (to: number) => {
    if (loaded.status !== 'ready' || to < 0 || to >= pages) return
    setPage(to)
    // The button that turned to the first or last page is gone from it.
    if (to === 0 || to === pages - 1) dialog.current?.focus({ preventScroll: true })
  }

  const width = step ? PAGE.why + PAGE.query : PAGE.story
  const box: Box = { x: (SCENE.width - width) / 2, y: TOP, width, height: PAGE.height }
  const away = { x: -(SCENE.width + seen.width) / 2 - 120, rotate: -8 }

  const footer = loaded.status === 'ready' && (
    <div className="flex h-[34px] shrink-0 items-end justify-between font-typewriter text-[14px] text-ink/70">
      <Turn onClick={() => turn(page - 1)} hidden={page === 0}>
        ‹ Back
      </Turn>
      <span role="status">
        Page {page + 1} of {pages}
      </span>
      <Turn onClick={() => turn(page + 1)} hidden={page === pages - 1}>
        {page + 1 < steps.length ? 'Next question ›' : 'The whole story ›'}
      </Turn>
    </div>
  )

  return (
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="How it was solved"
      tabIndex={-1}
      className="absolute flex text-ink shadow-[22px_30px_40px_rgba(6,3,1,0.6)] outline-none"
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
      initial={reduce ? { opacity: 0 } : away}
      animate={{
        x: 0,
        rotate: 0,
        opacity: 1,
        transition: reduce ? { duration: 0.15 } : { duration: 0.6, ease: [0.2, 0.7, 0.2, 1] },
      }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { ...away, transition: { duration: 0.4, ease: [0.5, 0, 0.8, 0.3] } }
      }
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') turn(page + 1)
        else if (e.key === 'ArrowLeft') turn(page - 1)
        else return
        e.preventDefault()
      }}
    >
      {step ? (
        <>
          <Sheet key={`${step.objective}-why`} width={PAGE.why} fold="right">
            <Reasoning bundle={bundle} step={step} number={page + 1} />
          </Sheet>
          <Sheet key={`${step.objective}-sql`} width={PAGE.query} fold="left" footer={footer}>
            <Query step={step} own={foundBy[step.objective]} />
          </Sheet>
        </>
      ) : (
        <Sheet key="story" width={PAGE.story} footer={footer}>
          <Heading bundle={bundle} label="How it was solved" title="The whole story" />
          <div className="mt-5 space-y-3.5 font-typed text-[15.5px] leading-[1.5] [&_strong]:font-bold">
            {loaded.status === 'ready' ? (
              <Markdown>{loaded.it.writeUp}</Markdown>
            ) : loaded.status === 'failed' ? (
              <p role="alert">
                The write-up didn’t come up from the archive. Put this down and try again.
              </p>
            ) : (
              <p className="text-ink/60">On its way up from the archive…</p>
            )}
          </div>
        </Sheet>
      )}
    </motion.div>
  )
}

/** A sheet of paper: what doesn't fit scrolls above its footer. `fold`: the side that meets the other sheet. */
function Sheet({
  width,
  fold,
  footer,
  children,
}: {
  width: number
  fold?: 'left' | 'right'
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      className="relative flex shrink-0 flex-col px-9 pt-7 pb-6"
      style={{
        ...paperStyle(),
        width,
        boxShadow:
          fold && `inset ${fold === 'left' ? '' : '-'}26px 0 26px -22px rgba(60,40,15,0.5)`,
      }}
    >
      <div className="-mr-5 min-h-0 flex-1 overflow-y-auto pr-5 [scrollbar-color:rgba(29,27,24,0.35)_transparent] [scrollbar-width:thin]">
        {children}
      </div>
      {footer}
    </section>
  )
}

function Turn({
  onClick,
  hidden,
  children,
}: {
  onClick: () => void
  hidden: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-w-[150px] cursor-pointer border-0 bg-transparent px-1 py-0.5 text-ink outline-none first:text-left last:text-right hover:underline focus-visible:underline ${hidden ? 'invisible' : ''}`}
    >
      {children}
    </button>
  )
}

function Heading({ bundle, label, title }: { bundle: CaseBundle; label: string; title: string }) {
  return (
    <div className="font-doc">
      <Letterhead />
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <Label>{label}</Label>
        <p className="shrink-0 text-[11.5px] text-ink/70">{caseLabel(bundle.number)}</p>
      </div>
      <h2 className="mt-1 text-[20px] leading-tight font-semibold">{title}</h2>
    </div>
  )
}

/** The left sheet: the question, what the file says about it, the answer, and who it wasn't. */
function Reasoning({
  bundle,
  step,
  number,
}: {
  bundle: CaseBundle
  step: SolutionStep
  number: number
}) {
  const objective = bundle.objectives.find((o) => o.id === step.objective)
  return (
    <>
      <Heading
        bundle={bundle}
        label={`Question ${number} of ${bundle.objectives.length}${objective?.unlocks.length ? ' · For the warrant' : ''}`}
        title={objective?.prompt ?? ''}
      />
      <Part title="What we knew" items={step.clues} />
      <h3 className="mt-6">
        <Label>Answer</Label>
      </h3>
      <p
        className="border-b-[1.5px] border-ink/45 mt-1 px-1 pb-1.5 font-typed text-[27px] leading-[1.15] font-bold"
        style={{ color: INK }}
      >
        {step.answer}
      </p>
      {step.ruledOut.length > 0 && <Part title="Red herrings" items={step.ruledOut} />}
    </>
  )
}

function Part({ title, items }: { title: string; items: string[] }) {
  return (
    <>
      <h3 className="mt-6">
        <Label>{title}</Label>
      </h3>
      <ul className="mt-1.5 list-disc space-y-1.5 pl-5 font-doc text-[15px] leading-[1.45] marker:text-ink/45">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </>
  )
}

const CODE =
  'm-0 mt-1.5 rounded-[2px] bg-ink/[0.06] px-3.5 py-3 font-mono text-[12px] leading-[1.5] break-words whitespace-pre-wrap [font-variant-ligatures:none]'

/** The right sheet: the bureau's query with its parts marked and explained, and the player's own under it. */
function Query({ step, own }: { step: SolutionStep; own: string | undefined }) {
  return (
    <>
      <h3>
        <Label>The query</Label>
      </h3>
      <pre className={CODE}>
        {splitAtNotes(step.query, step.notes).map((part, i) =>
          part.note === undefined ? (
            <span key={i}>{part.text}</span>
          ) : (
            <span key={i}>
              <mark className="rounded-[2px] bg-[#e9d36b]/70 text-ink">{part.text}</mark>
              <NoteNumber n={part.note} className="mx-1 text-[11px]" />
            </span>
          ),
        )}
      </pre>
      <ol className="m-0 mt-4 list-none space-y-2 p-0" style={{ color: INK }}>
        {step.notes.map(({ at, note }, i) => (
          <li key={at} className="flex gap-2.5 font-doc text-[15px] leading-[1.4]">
            <NoteNumber n={i + 1} className="mt-0.5 text-[12px]" />
            <span>{note}</span>
          </li>
        ))}
      </ol>
      {own !== undefined && (
        <>
          <h3 className="mt-6">
            <Label>Your query</Label>
          </h3>
          <pre className={CODE}>{own}</pre>
        </>
      )}
    </>
  )
}

/** A note's number, ringed in ink. */
function NoteNumber({ n, className }: { n: number; className: string }) {
  return (
    <span
      className={`inline-flex size-[1.45em] shrink-0 items-center justify-center rounded-full border-[1.2px] border-current font-doc leading-none font-semibold ${className}`}
      style={{ color: INK }}
    >
      {n}
    </span>
  )
}

/** The query cut up at the parts the notes are about, each with its note's number. The notes come in order. */
function splitAtNotes(query: string, notes: SolutionNote[]): { text: string; note?: number }[] {
  const parts: { text: string; note?: number }[] = []
  let from = 0
  notes.forEach(({ at }, i) => {
    const start = query.indexOf(at, from)
    if (start < 0) return
    if (start > from) parts.push({ text: query.slice(from, start) })
    parts.push({ text: at, note: i + 1 })
    from = start + at.length
  })
  if (from < query.length) parts.push({ text: query.slice(from) })
  return parts
}
