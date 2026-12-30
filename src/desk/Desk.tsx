import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDeskCases, type CurrentCase, type DeskCases } from '../case/load'
import { FILING_MS } from '../investigation/investigation'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import {
  clearProgress,
  readProgress,
  saveProgress,
  usePlayClock,
  useSaveProgress,
} from '../state/progress'
import { usePlayerStore } from '../state/player'
import { ArchiveBox, ArchiveBoxOpen } from './ArchiveBox'
import { CaseClosed } from './CaseClosed'
import { ACCEPTED_BEAT_MS, GAVE_UP_BEAT_MS, MEMO_AFTER_MS, REDUCED, STAMP_AT_S } from './closing'
import { CaseReport } from './CaseReport'
import { Computer } from './Computer'
import { DeskObject } from './DeskObject'
import { Desktop } from './Desktop'
import { useDesktop } from './desktopState'
import { WeeklyFolder, StoryFolder } from './folders'
import { DeskSurface } from './DeskSurface'
import {
  CAMERA_HOME,
  cameraCover,
  cameraFit,
  cameraSees,
  HOLOGRAM_PANEL,
  LAYOUT,
  openFolderBounds,
  SCENE,
  TILT,
  type Box,
} from './layout'
import { Lighting } from './Lighting'
import { HintPad } from './HintPad'
import { Notebook } from './Notebook'
import { OpenCaseFolder } from './OpenCaseFolder'
import { Ashtray, CoffeeRings, Mug, Newspaper, Pen } from './props'
import { PutDownHandle } from './PutDownHandle'
import { ReportPen } from './ReportPen'
import { SIGN_MS } from './penMotion'
import { isOver, REPORT_FILING_MS, useCaseReport } from './reportState'
import { SolutionHeld } from './Solution'
import { useFit } from './fit'
import { Stage } from './Stage'
import { WelcomeMemo, WelcomeMemoHeld } from './WelcomeMemo'

/**
 * What the player is looking at: the desk, the computer screen up close, the whole open case file up
 * close, the case report, the hint pad or the chief's welcome memo (how to play) held up, the archive box up close, or
 * the chief's memo on a case that is over, or its solution.
 */
type View =
  | 'desk'
  | 'computer'
  | 'folder'
  | 'report'
  | 'hints'
  | 'welcome'
  | 'archive'
  | 'result'
  | 'solution'

/** What the player picked while the case was still loading: it opens when the case arrives. */
type Wanted = 'folder' | 'computer' | 'hints' | 'welcome' | 'archive'

const DIVE = { duration: 0.8, ease: [0.5, 0, 0.2, 1] as const }

/** Switching the computer on: the hologram lights up fully on the desk, then the camera dives in. */
const POWER_ON_MS = 1150

/** An element's on-screen box in scene units, measured against the front layer's scene box. */
function measureInScene(el: HTMLElement | null, scene: HTMLElement | null): Box | undefined {
  if (!el || !scene) return undefined
  const r = el.getBoundingClientRect()
  const s = scene.getBoundingClientRect()
  const scale = s.width / SCENE.width
  if (!scale || !r.width) return undefined
  return {
    x: (r.left - s.left) / scale,
    y: (r.top - s.top) / scale,
    width: r.width / scale,
    height: r.height / scale,
  }
}

/**
 * The detective's desk: the whole game's main screen. It is laid out afresh for each case, as the player left
 * that case, and again when they start one over.
 */
export function Desk() {
  const cases = useDeskCases()
  const { current } = cases
  const caseId = current.status === 'ready' ? current.bundle.id : undefined
  const [attempt, setAttempt] = useState(0)
  const [wanted, setWanted] = useState<Wanted>()
  /** The case on the desk has just come out of the archive box. */
  const [fromBox, setFromBox] = useState(false)
  return (
    <CaseDesk
      key={`${caseId ?? ''}#${attempt}`}
      cases={{
        ...cases,
        choose: async (id) => {
          setFromBox(true)
          setWanted(undefined)
          return cases.choose(id)
        },
      }}
      fromBox={fromBox}
      again={attempt > 0}
      wanted={wanted}
      onWant={setWanted}
      onStartOver={() => {
        if (caseId) clearProgress(caseId)
        setWanted(undefined)
        setFromBox(false)
        setAttempt((n) => n + 1)
      }}
    />
  )
}

function CaseDesk({
  cases,
  fromBox,
  again,
  wanted,
  onWant,
  onStartOver,
}: {
  cases: DeskCases
  /** The case was just taken out of the archive box: the desk is laid out for it as the box goes back. */
  fromBox: boolean
  /** The player has just started the case over. */
  again: boolean
  wanted: Wanted | undefined
  onWant: (what: Wanted) => void
  onStartOver: () => void
}) {
  const current: CurrentCase = cases.current
  const bundle = current.status === 'ready' ? current.bundle : undefined
  /** The desk as the player left it, if they've been on this case before. */
  const [saved] = useState(() => readProgress(bundle?.id).desk)
  const reduce = useReducedMotion()
  // The chief only gets the report once the pen has written the signature.
  const report = useCaseReport(bundle, reduce ? 0 : REPORT_FILING_MS + SIGN_MS)
  const fit = useFit()
  /** The part of the scene the window shows, in scene units: wider or taller than 16:9 shows more desk. */
  const seen = { width: fit.width / fit.scale, height: fit.height / fit.scale }
  const desktop = useDesktop(bundle?.id, seen)
  /** Diving in, the camera grows the hologram until it covers the whole window, edge to edge. */
  const computerCamera = cameraCover(HOLOGRAM_PANEL, seen)
  const [view, setView] = useState<View>(fromBox ? 'archive' : 'desk')
  /** The computer starts switched off: its hologram first rises when the player uses it. */
  const [computerOn, setComputerOn] = useState(saved?.computerOn ?? false)
  /** The computer is lighting up on the desk; the camera dives in when it's done. */
  const [poweringUp, setPoweringUp] = useState(false)
  const powerTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(powerTimer.current), [])
  /** The full hologram shows once the camera has finished its dive. */
  const [screenOn, setScreenOn] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)
  const folderRef = useRef<HTMLButtonElement>(null)
  const penRef = useRef<HTMLButtonElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  /** Where the folder lay on screen when picked up, in scene units: the open one slides from there. */
  const [folderFrom, setFolderFrom] = useState<Box>(saved?.folderFrom ?? LAYOUT.weeklyFolder)
  /** Where the notebook lies now: the player can move it, and the case papers can't be dropped on it. */
  const [notebookAt, setNotebookAt] = useState<Box>(saved?.notebookAt ?? LAYOUT.notebook)
  /**
   * When the player opened the case file. Opening it starts the game: from then on it lies open on the desk
   * and stays open.
   */
  const [openedAt, setOpenedAt] = useState(saved?.openedAt)
  const caseOpen = openedAt !== undefined
  /** The case is over: solved, or the player gave up on it (`unsolved`). */
  const over = isOver(report.status)
  const unsolved = report.status === 'unsolved'
  /** It was over on an earlier visit: it is closed already, with nothing to play out. */
  const [overBefore] = useState(over)
  /** The case is over and its folder stamped CLOSED or UNSOLVED. */
  const [caseClosed, setCaseClosed] = useState(overBefore)
  /** The open case file lies shut on the desk: the player can shut it, it shuts on solving, and it opens again. */
  const [folderShut, setFolderShut] = useState(saved?.folderShut ?? false)
  /**
   * The pen has left the desk for the case report: from lifting off (once its cap is off) until it has
   * flown back. Its cap waits on the desk meanwhile.
   */
  const [penAway, setPenAway] = useState(false)
  /** Where the pen lay on screen when picked up, in scene units: centre, and how big it looked there. */
  const [penFrom, setPenFrom] = useState({
    x: LAYOUT.pen.x + LAYOUT.pen.width / 2,
    y: LAYOUT.pen.y + LAYOUT.pen.height / 2,
    scale: 1,
  })
  /** The hint pad is off the desk: from being picked up until it is back down. */
  const [padAway, setPadAway] = useState(false)
  /** The archive box is up close, likewise. */
  const [boxAway, setBoxAway] = useState(fromBox)
  useEffect(() => {
    if (!fromBox) return
    // The box goes back to its place, off the case it gave.
    returnFocus.current = folderRef.current
    // oxlint-disable-next-line react/set-state-in-effect
    setView('desk')
  }, [fromBox])
  /** The welcome memo is off the desk, likewise. */
  const [memoAway, setMemoAway] = useState(false)
  /** The cap comes off as soon as the report is picked up, and goes back on once the pen is home. */
  const capOff = view === 'report' || penAway
  /** Up close on the case file, the camera slides left and frames the whole open folder, cover and all. */
  const folderCamera = cameraFit(openFolderBounds(folderFrom), seen)
  /** Where the camera last came to rest: the desk past the window's edge is drawn while it looks there. */
  const [cameraAt, setCameraAt] = useState<View>('desk')
  const reach =
    view === 'folder' || cameraAt === 'folder' ? cameraSees(folderCamera, seen) : undefined

  const openCase = () => {
    setFolderFrom(measureInScene(folderRef.current, frontRef.current) ?? LAYOUT.weeklyFolder)
    setOpenedAt(Date.now())
  }
  const { status: loading } = current
  // Started over: the keyboard is on the folder, ready to open it.
  useEffect(() => {
    if (again) folderRef.current?.focus({ preventScroll: true })
  }, [again])

  const progress = useMemo(
    () => ({ openedAt, folderFrom, folderShut, computerOn, notebookAt }),
    [openedAt, folderFrom, folderShut, computerOn, notebookAt],
  )
  useSaveProgress(bundle?.id, 'desk', progress)
  usePlayClock(bundle?.id, caseOpen && !over)
  const goToComputer = () => {
    if (poweringUp) return
    returnFocus.current = document.activeElement as HTMLElement | null
    if (computerOn) {
      setView('computer')
      return
    }
    // The first time, it lights up on the desk first, then the camera dives in.
    setComputerOn(true)
    setPoweringUp(true)
    powerTimer.current = window.setTimeout(
      () => {
        setPoweringUp(false)
        setView('computer')
      },
      reduce ? 150 : POWER_ON_MS,
    )
  }
  const readFolder = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setView('folder')
  }
  const pickUpReport = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    // Once the case is closed, the pen brings back the chief's memo instead.
    if (!caseClosed) {
      const at = measureInScene(penRef.current, frontRef.current)
      // The pen lies turned: its upright height is what its box height says, less the turn.
      const turn = ((LAYOUT.pen.rotate ?? 0) * Math.PI) / 180
      const upright = LAYOUT.pen.width * Math.sin(turn) + LAYOUT.pen.height * Math.cos(turn)
      if (at)
        setPenFrom({
          x: at.x + at.width / 2,
          y: at.y + at.height / 2,
          scale: at.height / upright,
        })
    }
    setView(caseClosed ? 'result' : 'report')
  }
  const readHints = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setPadAway(true)
    setView('hints')
  }
  /** From the chief's memo, the way back stays the pen; from the file, the slip's button. */
  const readSolution = () => {
    if (view !== 'result') returnFocus.current = document.activeElement as HTMLElement | null
    setView('solution')
  }
  const readWelcome = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setMemoAway(true)
    setView('welcome')
  }
  const openBox = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setBoxAway(true)
    setView('archive')
  }
  // Read once it is put down: reloaded before that, it comes up again.
  useEffect(() => {
    if (view !== 'welcome') return
    return () => {
      usePlayerStore.setState({ welcomed: true })
    }
  }, [view])
  useEffect(() => {
    if (loading === 'loading') return
    if (wanted === 'folder' && !caseOpen) openCase()
    // The case arriving is the outside event here, not a render.
    // A new player reads how to play before anything else; putting it down leads to the case folder.
    if (!usePlayerStore.getState().welcomed) {
      // oxlint-disable-next-line react/set-state-in-effect
      readWelcome()
      returnFocus.current = folderRef.current
      return
    }
    // oxlint-disable-next-line react/set-state-in-effect
    if (wanted === 'computer') goToComputer()
    if (wanted === 'hints') readHints()
    if (wanted === 'welcome') readWelcome()
    if (wanted === 'archive') openBox()
    // Once, when the case has arrived.
  }, [wanted, loading]) // oxlint-disable-line react-hooks/exhaustive-deps
  const putDown = () => {
    setScreenOn(false)
    setView('desk')
  }

  useEffect(() => {
    if (view === 'desk') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setScreenOn(false)
      setView('desk')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view])

  useEffect(() => {
    if (view === 'desk') returnFocus.current?.focus({ preventScroll: true })
  }, [view])

  // Accepted: the report stays up a moment, then goes down; the folder shuts, CLOSED slams onto it, and
  // the chief's memo comes in. The same for a case given up on, with UNSOLVED and no wait. Started once per case; only leaving the desk cancels it.
  const closing = useRef(overBefore ? bundle?.id : undefined)
  const closingTimers = useRef<number[]>([])
  useEffect(() => () => closingTimers.current.forEach((t) => window.clearTimeout(t)), [])
  useEffect(() => {
    if (!over || !bundle || closing.current === bundle.id) return
    closing.current = bundle.id
    // Left before this has played out, the player comes back to a shut folder.
    const { desk } = readProgress(bundle.id)
    if (desk) saveProgress(bundle.id, { desk: { ...desk, folderShut: true } })
    const beat = unsolved ? GAVE_UP_BEAT_MS : reduce ? REDUCED.acceptedBeatMs : ACCEPTED_BEAT_MS
    const memo = reduce ? REDUCED.memoAfterMs : MEMO_AFTER_MS
    closingTimers.current.push(
      window.setTimeout(() => {
        setView('desk')
        setCaseClosed(true)
        setFolderShut(true)
      }, beat),
      window.setTimeout(() => {
        // The pen is the way back to the memo, so the keyboard returns there when it goes down.
        returnFocus.current = penRef.current
        setView('result')
      }, beat + memo),
    )
  }, [over, unsolved, bundle, reduce])

  return (
    <InvestigationProvider
      bundle={bundle}
      // Left switched on, the computer still shows the player's tables from the desk.
      active={view === 'computer' || (saved?.computerOn ?? false)}
      solved={report.status === 'accepted'}
      gaveUp={unsolved}
      filingMs={reduce ? 0 : FILING_MS}
    >
      <main className="h-full">
        <h1 className="sr-only">Cluery</h1>
        <Stage
          frontRef={frontRef}
          front={
            <>
              {/* Not brought in on the first draw: the box is already up when a case has come out of it. */}
              <AnimatePresence initial={false} onExitComplete={() => setBoxAway(false)}>
                {view === 'archive' && (
                  <ArchiveBoxOpen
                    key="archive"
                    cases={cases.archive}
                    thisWeek={cases.thisWeek}
                    onDesk={bundle?.id}
                    onChoose={cases.choose}
                  />
                )}
              </AnimatePresence>
              <AnimatePresence onExitComplete={() => setMemoAway(false)}>
                {view === 'welcome' && <WelcomeMemoHeld key="welcome" />}
              </AnimatePresence>
              <AnimatePresence onExitComplete={() => setPadAway(false)}>
                {view === 'hints' && (
                  <HintPad key="hints" from={notebookAt} ready={caseOpen} solved={over} />
                )}
              </AnimatePresence>
              <AnimatePresence>
                {view === 'report' && bundle && (
                  <CaseReport key="report" bundle={bundle} state={report} seen={seen} />
                )}
                {view === 'result' && bundle && (
                  <CaseClosed
                    key="result"
                    bundle={bundle}
                    openedAt={openedAt}
                    closedAt={report.acceptedAt ?? report.gaveUpAt}
                    unsolved={unsolved}
                    onReadSolution={readSolution}
                    playedMs={readProgress(bundle.id).playedMs}
                    seen={seen}
                  />
                )}
                {view === 'solution' && bundle && (
                  <SolutionHeld key="solution" bundle={bundle} seen={seen} />
                )}
              </AnimatePresence>
              {/* The uncapped pen, over the report; once it has flown back, its cap goes on again. */}
              <AnimatePresence onExitComplete={() => setPenAway(false)}>
                {view === 'report' && bundle && (
                  <ReportPen
                    key="pen"
                    from={penFrom}
                    onLift={() => setPenAway(true)}
                    signed={report.signed}
                  />
                )}
              </AnimatePresence>
            </>
          }
        >
          {/* The camera: everything on the desk moves together when it dives in. */}
          <motion.div
            className="absolute inset-0"
            style={{
              width: SCENE.width,
              height: SCENE.height,
              originX: 0.5,
              originY: 0.5,
              // Tells the browser the camera moves: it draws the desk once and moves the picture, instead of
              // redrawing the whole desk at every step of the zoom. In big windows that redraw can't keep up
              // and flashes black blocks on the way out of the computer.
              willChange: 'transform',
            }}
            animate={
              view === 'computer' ? computerCamera : view === 'folder' ? folderCamera : CAMERA_HOME
            }
            transition={
              reduce && (view === 'folder' || cameraAt === 'folder') ? { duration: 0 } : DIVE
            }
            onAnimationComplete={() => {
              setCameraAt(view)
              if (view === 'computer') setScreenOn(true)
            }}
            inert={view !== 'desk' && view !== 'folder'}
          >
            {/* The desk plane, leaning away, seen from 87°. It straightens as the camera dives in. */}
            <motion.div
              className="absolute inset-0"
              style={{
                transformPerspective: TILT.perspective,
                originX: 0.5,
                originY: TILT.originY,
              }}
              initial={false}
              animate={{ rotateX: view === 'computer' ? 0 : TILT.rotateX }}
              transition={DIVE}
              // Up close on the case file, only its papers can be handled.
              inert={view === 'folder'}
            >
              <DeskSurface seen={seen} reach={reach} />
              <CoffeeRings />
              <Newspaper />
              <Mug watched={view === 'desk'} />
              {/* Once the case is open, the pen writes its report. */}
              {caseOpen && bundle ? (
                <DeskObject
                  ref={penRef}
                  box={LAYOUT.pen}
                  label={caseClosed ? 'Read the chief’s memo' : 'Write the case report'}
                  tag={!caseClosed ? 'Case report' : unsolved ? 'Case unsolved' : 'Case closed'}
                  tagAt={{ x: -150, y: 40 }}
                  height={0.6}
                  onActivate={pickUpReport}
                >
                  <Pen fill cap={capOff ? 'off' : 'on'} body={!penAway} />
                </DeskObject>
              ) : (
                <Pen />
              )}
              <WelcomeMemo
                onOpen={loading === 'loading' ? () => onWant('welcome') : readWelcome}
                away={memoAway}
              />
              <Ashtray />
              <Notebook
                at={notebookAt}
                onMove={setNotebookAt}
                onOpen={loading === 'loading' ? () => onWant('hints') : readHints}
                away={padAway}
              />
              <StoryFolder />
              <WeeklyFolder
                ref={folderRef}
                current={current}
                onOpen={loading === 'loading' ? () => onWant('folder') : openCase}
                hidden={caseOpen}
                arriving={fromBox}
              />
              <ArchiveBox
                onOpen={loading === 'loading' ? () => onWant('archive') : openBox}
                away={boxAway}
              />
              <Computer
                current={current}
                desktop={desktop}
                onOpen={loading === 'loading' ? () => onWant('computer') : goToComputer}
                on={computerOn}
                rising={poweringUp && !reduce}
                straight={view === 'computer'}
                screen={seen}
                transition={DIVE}
              />
            </motion.div>
            {/* The open case file lies flat on the desk, inside the camera (it moves with the desk when
              the camera dives into the computer) and under the lamp like everything else. */}
            {caseOpen && (
              <OpenCaseFolder
                current={current}
                from={folderFrom}
                taken={[notebookAt]}
                shut={folderShut}
                settled={saved?.openedAt !== undefined}
                closed={
                  caseClosed
                    ? {
                        delay: reduce ? REDUCED.stampAtS : STAMP_AT_S,
                        settled: overBefore,
                        unsolved,
                      }
                    : undefined
                }
                onShut={() => {
                  setFolderShut(true)
                  // Shutting it up close puts it back down on the desk.
                  if (view === 'folder') setView('desk')
                }}
                onReopen={() => setFolderShut(false)}
                expanded={view === 'folder'}
                onExpand={readFolder}
                onStartOver={bundle && onStartOver}
                onReadSolution={readSolution}
              />
            )}
            {/* The lamp light belongs to the desk, so it moves with the camera. Up close the screen is all
              you see and it is its own light, so the lamp's shading fades out on the way in. */}
            <Lighting off={view === 'computer'} holo={computerOn} seen={seen} reach={reach} />
          </motion.div>
        </Stage>

        {/* Up close, the computer's desktop takes over the whole window. */}
        <AnimatePresence>
          {view === 'computer' && screenOn && (
            <motion.div
              key="screen"
              role="dialog"
              aria-modal="true"
              aria-label="Computer"
              className="fixed inset-0 z-40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.3 } }}
              // Leaving, it goes at once: the zoomed hologram under it is the same picture, and fading would
              // show both at once while the camera pulls back.
              exit={{ opacity: 0, transition: { duration: 0 } }}
            >
              {/* Drawn at the scene's scale, like the desk, so it lands exactly on the zoomed hologram. */}
              <div
                className="absolute top-0 left-0 origin-top-left"
                style={{ width: seen.width, height: seen.height, scale: fit.scale }}
              >
                <Desktop current={current} state={desktop} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Held up, the report dims the desk behind it; clicking the desk puts it down. */}
        <AnimatePresence initial={false}>
          {['report', 'hints', 'welcome', 'archive', 'result', 'solution'].includes(view) && (
            <motion.div
              key="dim"
              aria-hidden
              className="fixed inset-0 z-20 bg-black/45"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={putDown}
            />
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {view !== 'desk' && (
            <PutDownHandle
              key="handle"
              onClick={putDown}
              label={
                view === 'folder'
                  ? 'Back to the desk'
                  : view === 'archive'
                    ? 'Put it back'
                    : undefined
              }
              focus={view !== 'archive' && view !== 'solution'}
            />
          )}
        </AnimatePresence>
      </main>
    </InvestigationProvider>
  )
}
