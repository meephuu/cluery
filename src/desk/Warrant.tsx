import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { caseLabel } from '../case/load'
import type { CaseBundle, CaseObjective } from '../case/types'
import type { Checkpoint } from '../investigation/investigation'
import { WARRANT_JUDGE } from '../world/organisations'
import { AGENT, longDate } from './bureau'
import { Fields, Label } from './forms'
import { Stamp } from './paper'
import { SHEET_HELD } from './layout'
import { paperStyle } from './textures'
import { warrantNumber, warrantSources } from './warrants'

/** The court's ink for the judge's signature. */
const INK = '#1f2a4d'

/** `2027-01-04 23:52:10` as `4 January 2027, 23:52`. */
function grantedOn(at: string | undefined): string {
  if (!at) return ''
  const [date = '', time = ''] = at.split(' ')
  return `${longDate(date)}, ${time.slice(0, 5)}`
}

/** The Superior Court's scales, for the letterhead. */
function CourtSeal({ size }: { size: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      className="shrink-0"
    >
      <circle cx="24" cy="24" r="22" />
      <circle cx="24" cy="24" r="18.5" strokeWidth={0.8} />
      <path d="M24 12v22M17 34h14M14 17h20" />
      <path d="M14 17l-4 9h8zM34 17l-4 9h8z" strokeLinejoin="round" />
      <path d="M10 26a4 2 0 0 0 8 0M30 26a4 2 0 0 0 8 0" />
    </svg>
  )
}

/**
 * A search warrant from the Bellmont Superior Court, signed by Judge Honora Steele and stamped GRANTED.
 * Real text on paper: shown over the computer when it comes through, then kept in the case file.
 */
export function WarrantPaper({
  bundle,
  objective,
  checkpoint,
}: {
  bundle: CaseBundle
  objective: CaseObjective
  checkpoint: Checkpoint | undefined
}) {
  const sources = warrantSources(bundle, objective)
  return (
    <article className="relative px-7 py-6 font-doc text-[12.5px] leading-[1.6] text-ink">
      <div className="flex items-center gap-3 border-b-[3px] border-double border-ink/60 pb-3">
        <span className="text-ink/75">
          <CourtSeal size={42} />
        </span>
        <div className="leading-tight">
          <p className="text-[11.5px] font-semibold tracking-[0.16em] uppercase">
            Bellmont Superior Court
          </p>
          <p className="mt-0.5 text-[10.5px] tracking-[0.06em] text-ink/60">
            Criminal Division · Ashbury
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <div>
          <Label>Warrant for records</Label>
          <h2 className="mt-0.5 font-typewriter text-[22px] leading-tight">Search Warrant</h2>
        </div>
        <p className="text-[11.5px] text-ink/70">No. {warrantNumber(bundle, objective)}</p>
      </div>

      <Fields
        className="mt-3 border-y border-ink/20 py-2.5 text-[12px]"
        rows={[
          ['To', 'Bellmont Bureau of Investigation, Ashbury Office'],
          ['Applicant', `Agent ${AGENT}`],
          ['Case', `${caseLabel(bundle.number)}: ${bundle.title}`],
          ['Records of', sources.join(', ')],
        ]}
      />

      <p className="mt-4">
        Upon the sworn application of the bureau, and the court being satisfied there are reasonable
        grounds, the bearer is authorised to obtain the records of{' '}
        <strong className="font-semibold">{sources.join(' and ')}</strong> that bear on the case
        named above, and the holder of those records is ordered to hand them over without delay.
      </p>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div>
          <p
            className="font-hand text-[34px] leading-none whitespace-nowrap"
            style={{ color: INK, rotate: '-3deg' }}
          >
            Honora Steele
          </p>
          <p className="mt-1 border-t border-ink/45 pt-1 text-[11px] text-ink/70">
            Judge {WARRANT_JUDGE}, Bellmont Superior Court
          </p>
          {checkpoint?.grantedAt && (
            <p className="mt-0.5 text-[11px] text-ink/70">
              Signed {grantedOn(checkpoint.grantedAt)}
            </p>
          )}
        </div>
        <span className="shrink-0">
          <Stamp rotate={-8} size={30}>
            Granted
          </Stamp>
        </span>
      </div>
    </article>
  )
}

/**
 * The moment a warrant comes through: the signed warrant over the whole screen, its GRANTED stamp
 * landing, until the player files it with the case (it then lies in the case file on the desk).
 */
export function WarrantGranted({
  bundle,
  objective,
  checkpoint,
  onFile,
}: {
  bundle: CaseBundle
  objective: CaseObjective
  checkpoint: Checkpoint | undefined
  onFile: () => void
}) {
  const reduce = useReducedMotion()
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => button.current?.focus({ preventScroll: true }), [])

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Warrant granted"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-black/70"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          // Handled here: the desktop must not close a window as well.
          e.preventDefault()
          onFile()
        }
      }}
    >
      <p className="m-0 font-mono text-[12px] tracking-[0.3em] text-[#f2c27b]">
        WARRANT GRANTED · RECORDS UNSEALED
      </p>
      <motion.div
        className="shrink-0 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
        // An A4 sheet, the size of the case briefing as it looks on the desk.
        style={{ ...paperStyle(), ...SHEET_HELD }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: -40, rotate: 2 }}
        animate={{ opacity: 1, y: 0, rotate: -0.6 }}
        transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
      >
        <WarrantPaper bundle={bundle} objective={objective} checkpoint={checkpoint} />
      </motion.div>
      <button
        ref={button}
        type="button"
        className="cursor-default rounded-[1px] border border-[#f3f5f7] bg-[#f3f5f7] px-4 py-1.5 text-[13px] font-medium text-[#0b0c0e] outline-none hover:bg-[#f3f5f7]/85 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#f3f5f7]/80"
        onClick={onFile}
      >
        File it with the case
      </button>
    </motion.div>
  )
}
