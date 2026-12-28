import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useFit } from './fit'

/** How near the window's edge a tag may come, in pixels. */
const MARGIN = 8

/**
 * The small typed tag that names a desk object while it is pointed at. It belongs inside the object, at `at`
 * (scene units from its top left), but is drawn in front of the whole desk, so nothing lying over the object
 * covers it, and never past the window's edge.
 */
export function Tag({
  at,
  shown,
  children,
}: {
  at: { x: number; y: number }
  shown: boolean
  children: string
}) {
  const spot = useRef<HTMLSpanElement>(null)
  return (
    <>
      <span
        ref={spot}
        aria-hidden
        className="pointer-events-none absolute"
        style={{ left: at.x, top: at.y }}
      />
      {createPortal(
        <AnimatePresence>{shown && <Slip spot={spot}>{children}</Slip>}</AnimatePresence>,
        document.body,
      )}
    </>
  )
}

function Slip({ spot, children }: { spot: RefObject<HTMLSpanElement | null>; children: string }) {
  const { scale } = useFit()
  const slip = useRef<HTMLDivElement>(null)

  // Follows its object: that lifts, and the camera may still be on its way back to the desk.
  useLayoutEffect(() => {
    let frame = 0
    const follow = () => {
      const el = slip.current
      const to = spot.current?.getBoundingClientRect()
      if (el && to) {
        const within = (v: number, size: number, room: number) =>
          Math.max(MARGIN, Math.min(v, room - size * scale - MARGIN))
        const x = within(to.left, el.offsetWidth, window.innerWidth)
        const y = within(to.top, el.offsetHeight, window.innerHeight)
        el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [spot, scale])

  return (
    // Over the desk and its light, under whatever is held up.
    <div
      ref={slip}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-10 origin-top-left"
    >
      <motion.div
        data-tag
        className="px-3 py-1 font-typewriter text-[17px] whitespace-nowrap text-ink"
        style={{
          rotate: -3,
          background: '#ece2c9',
          clipPath: 'polygon(0 0, 100% 3%, 98% 100%, 2% 96%)',
        }}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.18 }}
      >
        {children}
      </motion.div>
    </div>
  )
}
