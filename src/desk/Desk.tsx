import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCurrentCase } from '../case/load'
import { Computer, Hologram } from './Computer'
import { DailyFolder, StoryFolder } from './folders'
import { DeskSurface } from './DeskSurface'
import { CAMERA_HOME, cameraOn, LAYOUT, SCENE, TILT, type Box } from './layout'
import { Lighting } from './Lighting'
import { OpenCaseFolder } from './OpenCaseFolder'
import { Ashtray, CoffeeRings, Mug, Newspaper, Pen } from './props'
import { PutDownHandle } from './PutDownHandle'
import { Stage } from './Stage'

/** What the player is looking at. */
type View = 'desk' | 'case' | 'computer'

const COMPUTER_CAMERA = cameraOn(LAYOUT.hologram)
/** Where the full-size hologram lands: exactly where the camera puts the desk one. */
const COMPUTER_SCREEN = {
  width: LAYOUT.hologram.width * COMPUTER_CAMERA.scale,
  height: LAYOUT.hologram.height * COMPUTER_CAMERA.scale,
}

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
  const [view, setView] = useState<View>('desk')
  /** The desk folder stays hidden until the open one has slid all the way back. */
  const [folderAway, setFolderAway] = useState(false)
  /** The full hologram shows once the camera has finished its dive. */
  const [screenOn, setScreenOn] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)
  const folderRef = useRef<HTMLButtonElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  /** Where the folder lay on screen when picked up, in scene units: the open one slides from there. */
  const [folderFrom, setFolderFrom] = useState<Box>(LAYOUT.dailyFolder)

  const open = (next: Exclude<View, 'desk'>) => {
    returnFocus.current = document.activeElement as HTMLElement | null
    if (next === 'case') {
      setFolderFrom(measureInScene(folderRef.current, frontRef.current) ?? LAYOUT.dailyFolder)
      setFolderAway(true)
    }
    setView(next)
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
    if (view === 'desk' && !folderAway) returnFocus.current?.focus({ preventScroll: true })
  }, [view, folderAway])

  return (
    <main className="h-full">
      <h1 className="sr-only">Cluery</h1>
      <Stage
        frontRef={frontRef}
        light={<Lighting />}
        front={
          <>
            {/* Dim the desk behind whatever is picked up. Clicking it puts the thing down. */}
            <AnimatePresence>
              {view !== 'desk' && (
                <motion.div
                  key="dim"
                  className="absolute -inset-[50%] bg-[#0a0502]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: view === 'computer' ? 0.55 : 0.5 }}
                  exit={{ opacity: 0 }}
                  onClick={putDown}
                />
              )}
            </AnimatePresence>

            <AnimatePresence onExitComplete={() => setFolderAway(false)}>
              {view === 'case' && <OpenCaseFolder key="case" current={current} from={folderFrom} />}
            </AnimatePresence>

            <AnimatePresence>
              {view === 'computer' && screenOn && (
                <motion.div
                  key="screen"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Computer"
                  className="absolute"
                  style={{
                    left: (SCENE.width - COMPUTER_SCREEN.width) / 2,
                    top: (SCENE.height - COMPUTER_SCREEN.height) / 2,
                    width: COMPUTER_SCREEN.width,
                    height: COMPUTER_SCREEN.height,
                  }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <Hologram current={current} />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        }
      >
        {/* The camera: everything on the desk moves together when it dives in. */}
        <motion.div
          className="absolute inset-0"
          style={{ width: SCENE.width, height: SCENE.height, originX: 0.5, originY: 0.5 }}
          animate={view === 'computer' ? COMPUTER_CAMERA : CAMERA_HOME}
          transition={DIVE}
          onAnimationComplete={() => {
            if (view === 'computer') setScreenOn(true)
          }}
          inert={view !== 'desk'}
        >
          {/* The desk plane, leaning away at about 80°. It straightens as the camera dives in. */}
          <motion.div
            className="absolute inset-0"
            style={{ transformPerspective: TILT.perspective, originX: 0.5, originY: TILT.originY }}
            initial={false}
            animate={{ rotateX: view === 'computer' ? 0 : TILT.rotateX }}
            transition={DIVE}
          >
            <DeskSurface />
            <CoffeeRings />
            <Newspaper />
            <Mug />
            <Pen />
            <Ashtray />
            <StoryFolder />
            <DailyFolder
              ref={folderRef}
              current={current}
              onOpen={() => open('case')}
              hidden={folderAway}
            />
            <Computer current={current} onOpen={() => open('computer')} screenOff={screenOn} />
          </motion.div>
        </motion.div>
      </Stage>

      <AnimatePresence>
        {view !== 'desk' && <PutDownHandle key="handle" onClick={putDown} />}
      </AnimatePresence>
    </main>
  )
}
