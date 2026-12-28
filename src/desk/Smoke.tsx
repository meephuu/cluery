import { useEffect, useRef } from 'react'
import { density, drift, RISE } from './smokeShape'

const WIDTH = 100
const HEIGHT = RISE + 10
/** Drawn finer than the scene, for sharp screens and the zoomed desk. */
const FINE = 2
const THREADS = 14
const STEPS = 44
const FRAME_MS = 1000 / 30

/**
 * A thin ribbon of smoke rising from `from` (in the parent's box). It moves only while `rising`; otherwise the
 * last of it stays as it is, costing nothing.
 */
export function Smoke({ from, rising }: { from: { x: number; y: number }; rising: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Seconds of smoke so far, kept while it stands still so it goes on from there. */
  const clock = useRef(20)

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !rising) return
    let frame = 0
    let last = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (last && now - last < FRAME_MS - 2) return
      // After a pause (a hidden tab) it goes on, it doesn't jump.
      clock.current += last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      draw(ctx, clock.current)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rising])

  return (
    <canvas
      ref={canvas}
      data-testid="smoke"
      width={WIDTH * FINE}
      height={HEIGHT * FINE}
      className="absolute"
      style={{ left: from.x - WIDTH / 2, top: from.y - HEIGHT, width: WIDTH, height: HEIGHT }}
    />
  )
}

function draw(ctx: CanvasRenderingContext2D, t: number) {
  ctx.setTransform(FINE, 0, 0, FINE, 0, 0)
  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  ctx.lineCap = 'butt'
  const at = (h: number, thread: number) =>
    [WIDTH / 2 + drift(h, thread, t), HEIGHT - h * RISE] as const
  for (let i = 0; i < THREADS; i++) {
    const thread = i / (THREADS - 1)
    // The sheet is thickest at its two edges, where it curls.
    const edge = i === 0 || i === THREADS - 1 ? 1.7 : 1
    for (let s = 0; s < STEPS; s++) {
      const h = s / STEPS
      const [x0, y0] = at(h, thread)
      const [x1, y1] = at((s + 1) / STEPS, thread)
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1, y1)
      ctx.lineWidth = 0.9 + h * 3.2
      ctx.strokeStyle = `rgba(214,216,220,${(0.15 * edge * density(h)).toFixed(4)})`
      ctx.stroke()
    }
  }
}
