import { motion, useReducedMotion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { place, type Box } from './layout'
import { castShadow } from './light'
import { Tag } from './Tag'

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
  /** Its tag shows. Picked up, it needs no name any more, even while it is still pointed at. */
  const [named, setNamed] = useState(false)
  const point = (at: boolean) => {
    setHot(at)
    setNamed(at)
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={() => {
        setNamed(false)
        onActivate()
      }}
      onHoverStart={() => point(true)}
      onHoverEnd={() => point(false)}
      onFocus={() => point(true)}
      onBlur={() => point(false)}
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
      <Tag at={tagAt} shown={named}>
        {tag}
      </Tag>
    </motion.button>
  )
}
