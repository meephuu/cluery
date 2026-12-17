import { type CSSProperties, type ReactNode, type Ref } from 'react'
import { useFit } from './fit'
import { SCENE } from './layout'

/**
 * The 1600×900 scene sits in the middle of the window, scaled to fit. Layers, all in scene units: the
 * desk itself (`children`: a surface big enough to fill any window, everything lying on it, and the
 * lamp light over it, all inside the camera) and anything held up in front of it (`front`).
 */
export function Stage({
  children,
  front,
  frontRef,
}: {
  children: ReactNode
  front?: ReactNode
  /** The front layer's scene box, for mapping screen positions into scene units. */
  frontRef?: Ref<HTMLDivElement>
}) {
  const { scale } = useFit()

  const scene: CSSProperties = {
    width: SCENE.width,
    height: SCENE.height,
    transform: `translate(-50%, -50%) scale(${scale})`,
  }

  // overflow-clip, not hidden: a hidden box can still be scrolled by focus, which left the desk
  // shifted sideways after the camera dived in and came back.
  return (
    <div className="relative h-full w-full overflow-clip" style={{ backgroundColor: '#120a05' }}>
      <div data-scene className="absolute top-1/2 left-1/2" style={scene}>
        {children}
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
