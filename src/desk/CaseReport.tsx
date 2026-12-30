import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { caseLabel, localDate } from '../case/load'
import type { CaseBundle } from '../case/types'
import type { AnswerKind } from '../lib/answers'
import { AGENT, ASSIGNED_BY, longDate } from './bureau'
import { Alert } from './Alert'
import { Fields, Label, Letterhead } from './forms'
import { SCENE, SHEET_HELD, type Box } from './layout'
import { Stamp } from './paper'
import { SIGN } from './penMotion'
import { isOver, mainObjective, type CaseReportState } from './reportState'
import { paperStyle } from './textures'

/** Where the report lands, in scene units: on top of the open case file's papers on the left. */
const REPORT_BOX: Box = { x: 207, y: 104, ...SHEET_HELD }

/** Blue-black fountain pen ink, for everything the player writes. */
const INK = '#1f2a4d'

const WHAT: Record<AnswerKind, string> = {
  name: 'Full name',
  plate: 'Plate number',
  number: 'A number, in figures',
  date: 'A date, e.g. 4 January 2027',
  text: 'In a few words',
}

const UNREADABLE: Record<AnswerKind, string> = {
  name: 'The chief can’t read that. Write the name out plainly.',
  plate: 'The chief can’t read that. Write the plate out plainly.',
  number: 'The chief wants a number here, in figures.',
  date: 'Write the date in full: 4 January 2027, or 2027-01-04.',
  text: 'The chief can’t read that. Write it out plainly.',
}

/** The chief's pencilled note on a returned report; it gets shorter each time. */
const RETURNED_NOTES = [
  'Doesn’t hold up. Check it again.',
  'Still wrong. Back to the records.',
  'No. Read the evidence again, slowly.',
]

/**
 * The case report: a bureau form the player picks up with the pen. It asks the case's main question;
 * the player writes the answer and signs it, which files it with the chief, who stamps it RETURNED or
 * ACCEPTED. Enter on the answer line signs it too. Under the signature the player can give up on the case, after
 * being asked: it closes unsolved.
 */
export function CaseReport({
  bundle,
  state,
  seen,
}: {
  bundle: CaseBundle
  state: CaseReportState
  /** The part of the scene the window shows, in scene units: the form slides in from past its corner. */
  seen: { width: number; height: number }
}) {
  const reduce = useReducedMotion()
  const objective = mainObjective(bundle)
  const { answer, setAnswer, signed, status, wrong, signAndFile, giveUp } = state
  const input = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  /** The player tried to sign with no answer written: say so. */
  const [tried, setTried] = useState(false)
  /** The player asked to give up: an alert asks if they're sure. */
  const [asking, setAsking] = useState(false)
  const giveUpButton = useRef<HTMLButtonElement>(null)
  const locked = status === 'filing' || isOver(status)
  /** Signed while the form is up: the signature is written out under the pen's nib, not just there. */
  const [wasSigned, setWasSigned] = useState(signed)
  const [writing, setWriting] = useState(false)
  if (wasSigned !== signed) {
    setWasSigned(signed)
    setWriting(signed && !reduce)
  }

  // Picking up the form puts the pen on the answer line, or on the form once it's accepted.
  useEffect(() => {
    if (status === 'accepted') sheet.current?.focus({ preventScroll: true })
    else input.current?.focus({ preventScroll: true })
    // Only on pick-up.
  }, []) // oxlint-disable-line react-hooks/exhaustive-deps

  const empty = !answer.trim()

  const sign = (e?: FormEvent) => {
    e?.preventDefault()
    if (empty) {
      setTried(true)
      input.current?.focus()
      return
    }
    setTried(false)
    signAndFile()
  }

  // Slid across the desk from past the window's top left corner, turned as if pushed over by hand.
  const edge = { x: (seen.width - SCENE.width) / 2, y: (seen.height - SCENE.height) / 2 }
  const away = {
    x: -(REPORT_BOX.x + REPORT_BOX.width + edge.x + 120),
    y: -(REPORT_BOX.y + REPORT_BOX.height + edge.y + 120),
    rotate: -16,
  }

  return (
    <motion.div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-label="Case report"
      tabIndex={-1}
      className="absolute text-ink shadow-[22px_30px_40px_rgba(6,3,1,0.6)] outline-none"
      style={{
        left: REPORT_BOX.x,
        top: REPORT_BOX.y,
        width: REPORT_BOX.width,
        height: REPORT_BOX.height,
        ...paperStyle(),
      }}
      initial={reduce ? { opacity: 0 } : away}
      animate={{
        x: 0,
        y: 0,
        rotate: -1.6,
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
      <form
        className="relative flex h-full flex-col px-9 py-7 font-doc text-[12.5px] leading-[1.6]"
        onSubmit={sign}
      >
        <Letterhead />
        <div className="mt-4 flex items-end justify-between">
          <div>
            <Label>Form BBI-7 · Case report</Label>
            <h2 className="mt-0.5 text-[19px] leading-tight font-semibold">Report of findings</h2>
          </div>
          <p className="text-[11.5px] text-ink/70">{caseLabel(bundle.number)}</p>
        </div>
        <Fields
          className="mt-3 border-y border-ink/20 py-2.5 text-[12px]"
          rows={[
            ['Case', bundle.title],
            ['To', ASSIGNED_BY],
            ['Reporting agent', `Agent ${AGENT}`],
            ['Date', longDate(localDate())],
          ]}
        />

        <Label className="mt-5 block">1 · The question</Label>
        <p className="mt-1 text-[14px] leading-snug font-medium">{objective?.prompt}</p>

        <label htmlFor="report-answer" className="mt-5 block">
          <Label>2 · Finding</Label>
          <span className="ml-2 text-[11px] text-ink/55 italic">
            {objective ? WHAT[objective.accept] : ''}
          </span>
        </label>
        <input
          ref={input}
          id="report-answer"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={answer}
          readOnly={locked}
          aria-invalid={status === 'unreadable' || status === 'returned'}
          aria-describedby="report-verdict"
          onChange={(e) => setAnswer(e.target.value)}
          className="mt-1 block h-[52px] w-full border-0 border-b-[1.5px] border-ink/45 bg-transparent px-1 font-hand text-[40px] leading-none outline-none focus:border-ink/80"
          style={{ color: INK }}
        />

        <Label className="mt-6 block">3 · Signature of reporting agent</Label>
        <div className="mt-1 flex h-[58px] items-end border-b-[1.5px] border-ink/45">
          {signed ? (
            <Signature writing={writing} />
          ) : (
            <button
              type="button"
              disabled={locked}
              className="mb-1.5 cursor-pointer border-0 bg-transparent px-1 font-typed text-[14px] text-ink/75 outline-none hover:text-ink focus-visible:text-ink focus-visible:underline"
              onClick={() => sign()}
            >
              ✕ Sign here to file it with the chief
            </button>
          )}
        </div>

        <div className="mt-1.5 flex h-[22px] justify-end">
          {!locked && (
            <button
              ref={giveUpButton}
              type="button"
              className="cursor-pointer border-0 bg-transparent px-1 font-typed text-[13px] text-ink/60 underline decoration-ink/30 underline-offset-[3px] outline-none hover:text-ink focus-visible:text-ink focus-visible:decoration-ink"
              onClick={() => setAsking(true)}
            >
              I can’t solve this one
            </button>
          )}
        </div>
        {asking && (
          <Alert
            title="Give up on this case?"
            no="Keep at it"
            yes="Give up"
            onNo={() => {
              setAsking(false)
              giveUpButton.current?.focus({ preventScroll: true })
            }}
            onYes={() => {
              setAsking(false)
              giveUp()
            }}
          >
            {bundle.title} goes down as unsolved, and you get to read how it was done. You can’t
            file a report on it after that, unless you start the case over.
          </Alert>
        )}

        {/* The chief's box: the verdict is stamped here. */}
        <div className="relative mt-2 min-h-[110px] flex-1 border border-dashed border-ink/30">
          <Label className="absolute top-1.5 left-2.5">For the Bureau Chief’s use only</Label>
          <AnimatePresence>
            {(status === 'returned' || status === 'accepted') && (
              <motion.div
                key={status === 'returned' ? `returned-${wrong}` : 'accepted'}
                aria-hidden
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-6"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={
                  reduce ? { duration: 0.1 } : { type: 'spring', stiffness: 700, damping: 30 }
                }
              >
                {status === 'returned' ? (
                  <Stamp rotate={-9} size={34}>
                    Returned
                  </Stamp>
                ) : (
                  <Stamp rotate={-7} size={34} color="#25407a">
                    Accepted
                  </Stamp>
                )}
                <p
                  className="mt-2 font-hand text-[26px] leading-tight"
                  style={{ color: status === 'returned' ? '#a3201c' : INK, rotate: '-3deg' }}
                >
                  {status === 'returned'
                    ? RETURNED_NOTES[Math.min(wrong, RETURNED_NOTES.length) - 1]
                    : 'Good work, agent.'}{' '}
                  — D.V.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="pt-4">
          <p
            id="report-verdict"
            role="status"
            className="m-0 min-h-[20px] font-typed text-[12.5px] leading-snug"
          >
            {status === 'filing' && <span className="text-ink/70">On the chief’s desk…</span>}
            {status === 'unreadable' && objective && (
              <span className="text-stamp-red">{UNREADABLE[objective.accept]}</span>
            )}
            {status === 'returned' && (
              <>
                <span className="text-stamp-red">Returned. The chief isn’t convinced.</span>
                <span className="text-ink/60"> Fix your answer and sign again.</span>
              </>
            )}
            {status === 'accepted' && <span>Accepted. The chief signed it off.</span>}
            {status === 'unreadable' && <span className="text-ink/60"> Then sign again.</span>}
            {status === 'draft' && tried && empty && (
              <span className="text-stamp-red">Write your answer first.</span>
            )}
          </p>
        </div>
      </form>
    </motion.div>
  )
}

/**
 * The agent's signature in ink, with a flourish under it. `writing`: it is being signed now, so the ink
 * runs out from left to right behind the pen's nib (see penMotion.ts).
 */
function Signature({ writing = false }: { writing?: boolean }) {
  return (
    <motion.span
      role="img"
      aria-label={`Signed: Agent ${AGENT}`}
      className="relative mb-0.5 ml-2 inline-block font-hand text-[42px] leading-none"
      style={{ color: INK, rotate: '-4deg' }}
      initial={writing ? { clipPath: 'inset(-30% 100% -60% 0)' } : false}
      animate={{ clipPath: 'inset(-30% 0% -60% 0)' }}
      transition={{ delay: SIGN.approach, duration: SIGN.write, ease: 'linear' }}
    >
      {AGENT}
      <svg
        aria-hidden
        viewBox="0 0 140 20"
        className="absolute -bottom-2 left-0 w-[140px]"
        fill="none"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M2 12 C30 4 60 18 90 9 S128 6 138 13" />
      </svg>
    </motion.span>
  )
}
