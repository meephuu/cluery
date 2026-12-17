import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type FormEvent } from 'react'
import type { CaseBundle, CaseObjective } from '../case/types'
import { useInvestigation } from '../investigation/investigation'
import type { AnswerKind } from '../lib/answers'
import { WARRANT_JUDGE } from '../world/organisations'
import { AGENT } from './bureau'
import type { DesktopState } from './desktopState'
import { warrantSources } from './warrants'

const WHAT: Record<AnswerKind, string> = {
  name: 'a full name',
  plate: 'a plate number',
  number: 'a number, in figures',
  date: 'a date, e.g. 4 January 2027',
  text: 'a few words',
}

const UNREADABLE: Record<AnswerKind, string> = {
  name: 'The clerk of court can’t read that. Write the name out plainly.',
  plate: 'The clerk of court can’t read that. Write the plate out plainly.',
  number: 'The court wants a number here, in figures.',
  date: 'Write the date in full: 4 January 2027, or 2027-01-04.',
  text: 'The clerk of court can’t read that. Write it out plainly.',
}

/** The judge's note on a denied application; shorter each time. */
const DENIED_NOTES = [
  'The court needs better grounds.',
  'Still not enough. Look again.',
  'Denied. Check your facts, agent.',
]

/**
 * An application to the Bellmont Superior Court for a warrant, laid over the Records Request window.
 * Its grounds are the case's checkpoint question: the right answer gets the warrant granted, a wrong one
 * is DENIED with a note from the judge. The typed answer stays when it closes.
 */
export function WarrantApplication({
  bundle,
  objective,
  state,
}: {
  bundle: CaseBundle
  objective: CaseObjective
  state: DesktopState
}) {
  const reduce = useReducedMotion()
  const { checkpoints, answerCheckpoint, filingMs } = useInvestigation()
  const checkpoint = checkpoints[objective.id]
  const answer = state.warrantDrafts[objective.id] ?? ''
  const input = useRef<HTMLInputElement>(null)
  const status = checkpoint?.status
  const filing = status === 'filing'
  const sources = warrantSources(bundle, objective)
  const tables = objective.unlocks.flatMap(
    (id) => bundle.sources.find((s) => s.id === id)?.tables.map((t) => t.name) ?? [],
  )

  useEffect(() => input.current?.focus({ preventScroll: true }), [])

  // Granted: the application closes and the signed warrant comes up over the desktop.
  const { setWarrantOpen, setWarrantShown } = state
  useEffect(() => {
    if (status !== 'granted') return
    setWarrantOpen(null)
    setWarrantShown(objective.id)
  }, [status, objective.id, setWarrantOpen, setWarrantShown])

  const close = () => state.setWarrantOpen(null)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!answer.trim()) {
      input.current?.focus()
      return
    }
    answerCheckpoint(objective.id, answer)
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Warrant application"
      className="absolute inset-0 z-10 flex items-center justify-center bg-[#060708]/80 p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          // Closes only the application, not the Records Request window under it.
          e.preventDefault()
          close()
        }
      }}
    >
      <motion.form
        className="relative flex w-full max-w-[600px] flex-col border border-[#f3f5f7]/30 bg-[#101114] px-6 pt-5 pb-5 shadow-[0_18px_40px_rgba(0,0,0,0.6)]"
        initial={reduce ? false : { y: 10 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onSubmit={submit}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="m-0 font-mono text-[10.5px] tracking-[0.22em] text-[#f2c27b]">
              BELLMONT SUPERIOR COURT · APPLICATION FOR A WARRANT
            </p>
            <h3 className="m-0 mt-1.5 text-[18px] leading-snug font-semibold">
              Records of {sources.join(' and ')}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close the application"
            className="-mt-1 -mr-2 flex h-[26px] w-[26px] shrink-0 cursor-default items-center justify-center border-0 bg-transparent text-[16px] text-[#f3f5f7]/60 outline-none hover:text-[#f3f5f7] focus-visible:outline-1 focus-visible:outline-[#f3f5f7]/70"
            onClick={close}
          >
            ✕
          </button>
        </div>

        <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-1 border-y border-[#f3f5f7]/12 py-2.5 font-mono text-[12px]">
          <dt className="text-[#f3f5f7]/45">TO</dt>
          <dd className="m-0 text-[#f3f5f7]/85">Judge {WARRANT_JUDGE}</dd>
          <dt className="text-[#f3f5f7]/45">APPLICANT</dt>
          <dd className="m-0 text-[#f3f5f7]/85">Agent {AGENT}, BBI Ashbury Office</dd>
          <dt className="text-[#f3f5f7]/45">RECORDS</dt>
          <dd className="m-0 text-[#f3f5f7]/85">{tables.join(', ')}</dd>
        </dl>

        <label htmlFor={`warrant-${objective.id}`} className="mt-4 block">
          <span className="font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
            GROUNDS
          </span>
          <span className="mt-1 block text-[15px] leading-snug font-medium text-[#f3f5f7]">
            {objective.prompt}
          </span>
        </label>
        <input
          ref={input}
          id={`warrant-${objective.id}`}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={answer}
          readOnly={filing}
          aria-invalid={status === 'denied' || status === 'unreadable'}
          aria-describedby={`warrant-${objective.id}-verdict`}
          placeholder={`Answer with ${WHAT[objective.accept]}`}
          onChange={(e) => state.setWarrantDraft(objective.id, e.target.value)}
          className="mt-2 block h-[38px] w-full rounded-[1px] border border-[#f3f5f7]/25 bg-[#0a0b0c] px-3 font-mono text-[14px] text-[#f3f5f7] outline-none placeholder:text-[#f3f5f7]/30 focus:border-[#f3f5f7]/70"
        />

        <div className="mt-4 flex min-h-[64px] items-center justify-between gap-4">
          <div id={`warrant-${objective.id}-verdict`} role="status" className="min-w-0">
            {filing && (
              <span className="flex flex-col gap-1.5 font-mono text-[12px] text-[#f2c27b]">
                With the court…
                <span aria-hidden className="block h-[2px] w-[140px] bg-[#f2c27b]/20">
                  <motion.span
                    className="block h-full origin-left bg-[#f2c27b]"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: filingMs / 1000, ease: 'linear' }}
                  />
                </span>
              </span>
            )}
            {status === 'unreadable' && (
              <span className="font-mono text-[12px] leading-snug text-[#f29a8a]">
                {UNREADABLE[objective.accept]}
              </span>
            )}
            {status === 'denied' && checkpoint && (
              <motion.span
                key={checkpoint.wrong}
                className="flex items-center gap-4"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduce ? { duration: 0.1 } : { type: 'spring', stiffness: 700, damping: 30 }
                }
              >
                <span
                  className="inline-block -rotate-6 rounded-[0.12em] border-[0.12em] border-[#f29a8a] px-2 pt-1 pb-0.5 font-stamp text-[24px] leading-none tracking-[0.08em] text-[#f29a8a]"
                  aria-hidden
                >
                  DENIED
                </span>
                <span className="text-[13.5px] leading-snug text-[#f3f5f7]/85">
                  “{DENIED_NOTES[Math.min(checkpoint.wrong, DENIED_NOTES.length) - 1]}”
                  <span className="block font-mono text-[11px] text-[#f3f5f7]/45">
                    Judge {WARRANT_JUDGE}
                  </span>
                  <span className="sr-only">Denied.</span>
                </span>
              </motion.span>
            )}
          </div>
          <button
            type="submit"
            disabled={filing}
            className="shrink-0 cursor-default rounded-[1px] border border-[#f3f5f7] bg-[#f3f5f7] px-4 py-1.5 text-[13px] font-medium text-[#0b0c0e] outline-none hover:bg-[#f3f5f7]/85 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#f3f5f7]/80 disabled:opacity-50"
          >
            Submit to the court
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
