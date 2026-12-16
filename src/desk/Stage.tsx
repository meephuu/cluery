import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { SCENE } from './layout'

/** Scale that fits the whole scene in the window. Extra space shows more desk. */
function fitScale(): number {
  if (typeof window === 'undefined') return 1
  return Math.min(window.innerWidth / SCENE.width, window.innerHeight / SCENE.height)
}

/**
 * The 1600×900 scene sits in the middle of the window, scaled to fit. Layers, all in scene units: the
 * desk itself (`children`, which draws a surface big enough to fill any window), the light falling on
 * it (`light`, drawn over the desk in the same layer so blend modes mix with it), and what the player
 * has picked up (`front`, above the light so documents read true).
 */
export function Stage({
  children,
  light,
  front,
  frontRef,
}: {
  children: ReactNode
  light?: ReactNode
  front?: ReactNode
  /** The front layer's scene box, for mapping screen positions into scene units. */
  frontRef?: Ref<HTMLDivElement>
}) {
  const [scale, setScale] = useState(fitScale)

  useLayoutEffect(() => {
    const update = () => setScale(fitScale())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  const scene: CSSProperties = {
    width: SCENE.width,
    height: SCENE.height,
    transform: `translate(-50%, -50%) scale(${scale})`,
  }

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: '#120a05' }}>
      <div className="absolute top-1/2 left-1/2" style={scene}>
        {children}
        {/* Same layer as the desk, so the light's blend modes mix with it. */}
        {light}
      </div>
      <div
        ref={frontRef}
        className="pointer-events-none absolute top-1/2 left-1/2 z-30 [&>*]:pointer-events-auto"
        style={scene}
      >
        {front}
      </div>
    </div>
  )
}
