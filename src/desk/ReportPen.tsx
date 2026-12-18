import { motion, useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Pen } from './props'
import { CARRY, NIB, PEN_ON_REPORT, SIGN, SIGNATURE_PATH, UNCAP } from './penMotion'

const AT = PEN_ON_REPORT

/** Where the nib's tip is when the pen rests on the report, in scene units. */
const NIB_AT_REST = (() => {
  const turn = ((AT.rotate ?? 0) * Math.PI) / 180
  const dx = NIB.x - AT.width / 2
  const dy = NIB.y - AT.height / 2
  return {
    x: AT.x + AT.width / 2 + dx * Math.cos(turn) - dy * Math.sin(turn),
    y: AT.y + AT.height / 2 + dx * Math.sin(turn) + dy * Math.cos(turn),
  }
})()

/** How far to move the resting pen to put its nib on a point of the report. */
const toNib = (p: { x: number; y: number }) => ({ x: p.x - NIB_AT_REST.x, y: p.y - NIB_AT_REST.y })

/**
 * The uncapped pen, picked up off the desk with the case report. It waits on the desk while its cap comes
 * off (the pen there is drawn by the desk until `onLift`), then lifts from where it lay (`from`: its
 * centre in scene units and how much bigger it looks there) and settles beside the answer line. When the
 * report is signed it writes the signature on the signature line, then goes back to rest. Put down, it
 * flies back to the desk.
 */
export function ReportPen({
  from,
  onLift,
  signed,
}: {
  from: { x: number; y: number; scale: number }
  /** It has left the desk: the desk stops drawing it. */
  onLift: () => void
  signed: boolean
}) {
  const reduce = useReducedMotion()
  const [lifted, setLifted] = useState(false)
  const [scope, animate] = useAnimate<HTMLDivElement>()

  useEffect(() => {
    const t = window.setTimeout(
      () => {
        setLifted(true)
        onLift()
      },
      reduce ? 0 : UNCAP.duration * 1000,
    )
    return () => window.clearTimeout(t)
    // Once, as it is picked up.
  }, []) // oxlint-disable-line react-hooks/exhaustive-deps

  // Signed while it is on the report: write the signature, then back to rest.
  const [wasSigned, setWasSigned] = useState(signed)
  const [signings, setSignings] = useState(0)
  if (wasSigned !== signed) {
    setWasSigned(signed)
    if (signed) setSignings((n) => n + 1)
  }
  useEffect(() => {
    if (!signings || reduce || !scope.current) return
    const first = toNib(SIGNATURE_PATH[0]!)
    const path = SIGNATURE_PATH.map(toNib)
    const controls = animate([
      [scope.current, { x: first.x, y: first.y }, { duration: SIGN.approach, ease: 'easeInOut' }],
      [
        scope.current,
        { x: path.map((p) => p.x), y: path.map((p) => p.y) },
        { duration: SIGN.write, ease: 'linear' },
      ],
      [scope.current, { x: 0, y: 0 }, { duration: SIGN.back, ease: 'easeInOut' }],
    ])
    return () => controls.stop()
  }, [signings, reduce, animate, scope])

  // From where it lay on the desk, centre to centre, at the size it looked there.
  const away = {
    x: from.x - (AT.x + AT.width / 2),
    y: from.y - (AT.y + AT.height / 2),
    rotate: 12,
    scale: from.scale,
  }
  const delay = reduce ? 0 : UNCAP.duration

  return (
    // The signing moves this frame; the pen inside it is carried over, turned and laid down.
    <div
      ref={scope}
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: AT.x, top: AT.y, width: AT.width, height: AT.height }}
    >
      <motion.div
        className="h-full w-full"
        style={{ filter: 'drop-shadow(14px 18px 10px rgba(6,3,1,0.55))' }}
        initial={reduce ? { opacity: 0, rotate: AT.rotate } : { ...away, opacity: 0 }}
        animate={{
          x: 0,
          y: 0,
          rotate: AT.rotate,
          scale: reduce ? 1 : [from.scale, 1.08, 1],
          opacity: 1,
          transition: reduce
            ? { duration: 0.15 }
            : {
                default: { duration: CARRY.over, delay, ease: [0.3, 0.1, 0.2, 1] },
                // It appears at once, exactly over the pen the desk stops drawing.
                opacity: { duration: 0, delay },
              },
        }}
        exit={
          reduce
            ? { opacity: 0, transition: { duration: 0.15 } }
            : {
                ...away,
                scale: [1, 1.08, from.scale],
                // Put down before it ever left the desk: nothing to fly back.
                opacity: lifted ? 1 : 0,
                transition: { duration: lifted ? CARRY.back : 0, ease: [0.5, 0, 0.6, 1] },
              }
        }
      >
        <Pen fill cap="none" />
      </motion.div>
    </div>
  )
}
