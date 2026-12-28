import { motion, useReducedMotion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { place, type Box } from './layout'
import { castShadow } from './light'

interface DeskObjectProps {
  box: Box
  /** Accessible name, e.g. "Open the Weekly Case". */
  label: string
  /** The typed paper tag shown on hover, e.g. "Weekly Case #001". */
  tag: string
  /** Where the tag sits, in scene units relative to the object's top left. */
  tagAt?: { x: number; y: number }
  onActivate: () => void
  children: ReactNode
  className?: string
  /** How tall the object stands off the desk: taller things cast longer shadows. Default 1. */
  height?: number
  ref?: React.Ref<HTMLButtonElement>
}

/**
 * Something on the desk the player can pick up: it lifts on hover or keyboard focus, its shadow softens
 * and a small typed tag names it. Its shadow falls away from the lamp (see light.ts).
 */
export function DeskObject({
  box,
  label,
  tag,
  tagAt = { x: box.width - 40, y: box.height - 30 },
  onActivate,
  children,
  className,
  height = 1,
  ref,
}: DeskObjectProps) {
  const reduce = useReducedMotion()
  const [hot, setHot] = useState(false)

  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={onActivate}
      onHoverStart={() => setHot(true)}
      onHoverEnd={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      className={`cursor-pointer border-0 bg-transparent p-0 text-left ${className ?? ''}`}
      style={{ ...place(box), rotate: box.rotate ?? 0 }}
      animate={{
        scale: hot && !reduce ? 1.025 : 1,
        y: hot && !reduce ? -6 : 0,
        filter: castShadow(box, { lifted: hot, height }),
      }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
    >
      {children}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute z-10 whitespace-nowrap px-3 py-1 font-typewriter text-[17px] text-ink"
        style={{
          left: tagAt.x,
          top: tagAt.y,
          rotate: -(box.rotate ?? 0) - 3,
          background: '#ece2c9',
          boxShadow: '3px 4px 6px rgba(0,0,0,0.45)',
          clipPath: 'polygon(0 0, 100% 3%, 98% 100%, 2% 96%)',
        }}
        initial={false}
        animate={{ opacity: hot ? 1 : 0, y: hot ? 0 : 6 }}
        transition={{ duration: 0.18 }}
      >
        {tag}
      </motion.span>
    </motion.button>
  )
}
