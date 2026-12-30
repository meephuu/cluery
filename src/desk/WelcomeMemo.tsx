import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { DeskObject } from './DeskObject'
import { Label, Letterhead } from './forms'
import { LAYOUT, SCENE, SHEET_HELD, type Box } from './layout'
import { paperStyle } from './textures'

const HOME = LAYOUT.welcome
const MEMO_BOX: Box = {
  x: (SCENE.width - SHEET_HELD.width) / 2,
  y: (SCENE.height - SHEET_HELD.height) / 2,
  ...SHEET_HELD,
}

/** The chief's welcome memo where it lies on the desk: the player can pick it up again any time. */
export function WelcomeMemo({ onOpen, away }: { onOpen: () => void; away: boolean }) {
  return (
    <DeskObject
      box={HOME}
      label="How to play"
      tag="How to play"
      tagAt={{ x: -40, y: HOME.height - 20 }}
      height={0.2}
      onActivate={onOpen}
      className={away ? 'opacity-0' : undefined}
    >
      <div
        aria-hidden
        className="absolute top-0 left-0 origin-top-left"
        style={{ ...SHEET_HELD, ...paperStyle(), scale: HOME.width / SHEET_HELD.width }}
      >
        <HowToPlay />
      </div>
    </DeskObject>
  )
}

/** The memo held up to read. It comes up from its place on the desk and goes back there. */
export function WelcomeMemoHeld() {
  const reduce = useReducedMotion()
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => sheet.current?.focus({ preventScroll: true }), [])
  const onDesk = {
    x: HOME.x + HOME.width / 2 - SCENE.width / 2,
    y: HOME.y + HOME.height / 2 - SCENE.height / 2,
    scale: HOME.width / SHEET_HELD.width,
    rotate: HOME.rotate,
  }
  return (
    <motion.div
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play"
      tabIndex={-1}
      className="absolute text-ink shadow-[22px_30px_40px_rgba(6,3,1,0.6)] outline-none"
      style={{
        left: MEMO_BOX.x,
        top: MEMO_BOX.y,
        width: MEMO_BOX.width,
        height: MEMO_BOX.height,
        ...paperStyle(),
      }}
      initial={reduce ? { opacity: 0 } : onDesk}
      animate={{ x: 0, y: 0, scale: 1, rotate: -0.8, opacity: 1 }}
      exit={reduce ? { opacity: 0 } : onDesk}
      transition={reduce ? { duration: 0.15 } : { duration: 0.5, ease: [0.3, 0.1, 0.2, 1] }}
      onClick={(e) => e.stopPropagation()}
    >
      <HowToPlay titleId="how-to-play" />
    </motion.div>
  )
}

/** What is typed on the memo: what to do, each step beside the thing on the desk that does it. */
function HowToPlay({ titleId }: { titleId?: string }) {
  return (
    <div className="flex h-full flex-col px-9 py-7 font-doc text-[14.5px] leading-[1.42] text-ink">
      <Letterhead />
      <Label className="mt-4">Memorandum · New agents</Label>
      <h2 id={titleId} className="mt-0.5 text-[23px] leading-tight font-semibold">
        How to play
      </h2>
      <p className="mt-3 font-typed text-[15px] leading-[1.45]">
        Welcome, agent. A new case lands on this desk every Monday, and there are more in the
        archive box. Find the answer and close it.
      </p>
      <ol className="mt-3 flex list-none flex-col gap-[9px] p-0">
        <Step title="Read the case file" art={<FolderSketch />}>
          The briefing says what happened and ends with the question to answer. Look at the evidence
          too.
        </Step>
        <Step title="Search the records" art={<ComputerSketch />}>
          On the computer, request tables from the city’s organisations and search them with SQL.
          You’ll need SELECT, WHERE and JOIN. For some records you must win a warrant first, by
          answering a smaller question.
        </Step>
        <Step title="Write the report" art={<PenSketch />}>
          Pick up the pen, write your answer and sign it. A wrong one is sent back and counted, but
          you can try again.
        </Step>
        <Step title="Stuck? Read a hint" art={<NotebookSketch />}>
          They’re in the notebook, one to a page. If a case beats you, give up on the report and
          read how it was solved.
        </Step>
        <Step title="Watch the coffee" art={<MugSketch />}>
          The fuller the mug, the closer you are to the answer. Point at it to see how far you’ve
          come.
        </Step>
      </ol>
      <div className="mt-auto flex items-end justify-between gap-6">
        <p className="m-0 max-w-[290px] text-[13px] text-ink/70">
          Take your time: your progress is saved in this browser. This memo stays on the desk.
        </p>
        <p className="m-0 rotate-[-3deg] font-hand text-[34px] leading-none text-[#26221d]">
          D. Vane
        </p>
      </div>
    </div>
  )
}

function Step({ title, art, children }: { title: string; art: ReactNode; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[46px_1fr] items-start gap-4">
      <svg
        aria-hidden
        viewBox="0 0 46 40"
        className="mt-0.5 h-10 w-[46px] text-[#1f2a4d]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {art}
      </svg>
      <div>
        <h3 className="m-0 text-[16px] leading-tight font-semibold">{title}</h3>
        <p className="m-0 mt-0.5">{children}</p>
      </div>
    </li>
  )
}

// Pen sketches of the things on the desk, in a 46×40 box.

const FolderSketch = () => (
  <>
    <path d="M5 34V8q0-2 2-2h10l3 4h19q2 0 2 2v22q0 2-2 2H7q-2 0-2-2z" fill="#e3c98f" />
    <path d="M12 18h22M12 23h22M12 28h13" strokeWidth="1.2" />
  </>
)

const ComputerSketch = () => (
  <>
    <path d="M9 4h28v16H9z" fill="#cfdbe6" />
    <path d="M13 9h9M13 13h15" strokeWidth="1.2" />
    <path d="M6 22h34l3 13H3z" fill="#d9d2c2" />
    <path d="M10 26h26M9 30h28" strokeWidth="1.2" strokeDasharray="2.5 2" />
  </>
)

const PenSketch = () => (
  <>
    <path d="M36 4l5 5-21 21-8 3 3-8z" fill="#d9d2c2" />
    <path d="M30 10l5 5M15 25l5 5" strokeWidth="1.2" />
    <path d="M4 36q5-4 9 0t9 0 9 0" strokeWidth="1.2" />
  </>
)

const NotebookSketch = () => (
  <>
    <path d="M11 7h24v30H11z" fill="#f6efdd" />
    <path d="M15 4v6M20 4v6M26 4v6M31 4v6" />
    <path d="M15 17h16M15 22h16M15 27h10" strokeWidth="1.2" />
  </>
)

const MugSketch = () => (
  <>
    <path d="M33 17h8q2 0 2 3t-2 3h-8" fill="#f6efdd" />
    <circle cx="20" cy="20" r="15.5" fill="#f6efdd" />
    <circle cx="20" cy="20" r="10.5" fill="#4a2814" />
  </>
)
