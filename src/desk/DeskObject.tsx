import { motion, useReducedMotion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { place, type Box } from './layout'

interface DeskObjectProps {
  box: Box
  /** Accessible name, e.g. "Open the Daily Case". */
  label: string
  /** The typed paper tag shown on hover, e.g. "Daily Case #001". */
  tag: string
  /** Where the tag sits, in scene units relative to the object's top left. */
  tagAt?: { x: number; y: number }
  onActivate: () => void
  children: ReactNode
  className?: string
  /** Drop shadow at rest and lifted, as CSS filter drop-shadow lists. */
  shadow?: { rest: string; lifted: string }
  ref?: React.Ref<HTMLButtonElement>
}

const DEFAULT_SHADOW = {
  rest: 'drop-shadow(10px 14px 10px rgba(8,4,2,0.55))',
  lifted: 'drop-shadow(22px 30px 22px rgba(8,4,2,0.45))',
}

/**
 * Something on the desk the player can pick up: it lifts on hover or keyboard focus, its shadow softens
 * and a small typed tag names it. Light falls from the top left, so shadows go down and right.
 */
export function DeskObject({
  box,
  label,
  tag,
  tagAt = { x: box.width - 40, y: box.height - 30 },
  onActivate,
  children,
  className,
  shadow = DEFAULT_SHADOW,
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
        filter: hot ? shadow.lifted : shadow.rest,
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
