import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCurrentCase } from '../case/load'
import { FILING_MS } from '../investigation/investigation'
import { InvestigationProvider } from '../investigation/InvestigationProvider'
import { CaseReport } from './CaseReport'
import { Computer } from './Computer'
import { DeskObject } from './DeskObject'
import { Desktop } from './Desktop'
import { useDesktop } from './desktopState'
import { DailyFolder, StoryFolder } from './folders'
import { DeskSurface } from './DeskSurface'
import { CAMERA_HOME, cameraCover, HOLOGRAM_PANEL, LAYOUT, SCENE, TILT, type Box } from './layout'
import { Lighting } from './Lighting'
import { Notebook } from './Notebook'
import { OpenCaseFolder } from './OpenCaseFolder'
import { Ashtray, CoffeeRings, Mug, Newspaper, Pen } from './props'
import { PutDownHandle } from './PutDownHandle'
import { useCaseReport } from './reportState'
import { useFit } from './fit'
import { Stage } from './Stage'

/** What the player is looking at: the desk, the computer screen up close, or the case report held up. */
type View = 'desk' | 'computer' | 'report'

const DIVE = { duration: 0.8, ease: [0.5, 0, 0.2, 1] as const }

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

/** The detective's desk: the whole game's main screen. */
export function Desk() {
  const current = useCurrentCase()
  const bundle = current.status === 'ready' ? current.bundle : undefined
  const desktop = useDesktop()
  const reduce = useReducedMotion()
  const report = useCaseReport(bundle, reduce ? 0 : undefined)
  const fit = useFit()
  /** The part of the scene the window shows, in scene units: wider or taller than 16:9 shows more desk. */
  const seen = { width: fit.width / fit.scale, height: fit.height / fit.scale }
  /** Diving in, the camera grows the hologram until it covers the whole window, edge to edge. */
  const computerCamera = cameraCover(HOLOGRAM_PANEL, seen)
  const [view, setView] = useState<View>('desk')
  /** Opening the case file starts the game: from then on it lies open on the desk and stays open. */
  const [caseOpen, setCaseOpen] = useState(false)
  /** The full hologram shows once the camera has finished its dive. */
  const [screenOn, setScreenOn] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)
  const folderRef = useRef<HTMLButtonElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  /** Where the folder lay on screen when picked up, in scene units: the open one slides from there. */
  const [folderFrom, setFolderFrom] = useState<Box>(LAYOUT.dailyFolder)
  /** Where the notebook lies now: the player can move it, and the case papers can't be dropped on it. */
  const [notebookAt, setNotebookAt] = useState<Box>(LAYOUT.notebook)

  const openCase = () => {
    setFolderFrom(measureInScene(folderRef.current, frontRef.current) ?? LAYOUT.dailyFolder)
    setCaseOpen(true)
  }
  const goToComputer = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setView('computer')
  }
  const pickUpReport = () => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setView('report')
  }
  const putDown = useCallback(() => {
    setScreenOn(false)
    setView('desk')
  }, [])

  useEffect(() => {
    if (view === 'desk') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') putDown()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, putDown])

  useEffect(() => {
    if (view === 'desk') returnFocus.current?.focus({ preventScroll: true })
  }, [view])

  return (
    <InvestigationProvider
      bundle={bundle}
      active={view === 'computer'}
      filingMs={reduce ? 0 : FILING_MS}
    >
      <main className="h-full">
        <h1 className="sr-only">Cluery</h1>
        <Stage
          frontRef={frontRef}
          front={
            <AnimatePresence>
              {view === 'report' && bundle && (
                <CaseReport key="report" bundle={bundle} state={report} seen={seen} />
              )}
            </AnimatePresence>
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
            animate={view === 'computer' ? computerCamera : CAMERA_HOME}
            transition={DIVE}
            onAnimationComplete={() => {
              if (view === 'computer') setScreenOn(true)
            }}
            inert={view !== 'desk'}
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
            >
              <DeskSurface seen={seen} />
              <CoffeeRings />
              <Newspaper />
              <Mug />
              {/* Once the case is open, the pen writes its report. */}
              {caseOpen && bundle ? (
                <DeskObject
                  box={LAYOUT.pen}
                  label="Write the case report"
                  tag="Case report"
                  tagAt={{ x: -150, y: 40 }}
                  height={0.6}
                  onActivate={pickUpReport}
                >
                  <Pen fill />
                </DeskObject>
              ) : (
                <Pen />
              )}
              <Ashtray />
              <Notebook at={notebookAt} onMove={setNotebookAt} />
              <StoryFolder />
              <DailyFolder ref={folderRef} current={current} onOpen={openCase} hidden={caseOpen} />
              <Computer
                current={current}
                desktop={desktop}
                onOpen={goToComputer}
                straight={view === 'computer'}
                screen={seen}
                transition={DIVE}
              />
            </motion.div>
            {/* The open case file lies flat on the desk, inside the camera (it moves with the desk when
              the camera dives into the computer) and under the lamp like everything else. */}
            {caseOpen && (
              <OpenCaseFolder current={current} from={folderFrom} taken={[notebookAt]} />
            )}
            {/* The lamp light belongs to the desk, so it moves with the camera. Up close the screen is all
              you see and it is its own light, so the lamp's shading fades out on the way in. */}
            <Lighting off={view === 'computer'} seen={seen} />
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
        <AnimatePresence>
          {view === 'report' && (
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

        <AnimatePresence>
          {view !== 'desk' && <PutDownHandle key="handle" onClick={putDown} />}
        </AnimatePresence>
      </main>
    </InvestigationProvider>
  )
}
