import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'

/** A paper tab at the top of the view: the visible way back to the desk (Esc and clicking away work too). */
export function PutDownHandle({
  onClick,
  label = 'Put it down',
  focus = true,
}: {
  onClick: () => void
  label?: string
  /** Takes the keyboard when it comes in. Not where what is held up needs the arrow keys. */
  focus?: boolean
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true })
  }, [focus])

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="fixed top-0 left-1/2 z-50 -translate-x-1/2 cursor-pointer border-0 px-6 pt-3 pb-2 font-typewriter text-[16px] whitespace-nowrap text-ink"
      style={{
        background: '#ece2c9',
        boxShadow: '0 4px 10px rgba(0,0,0,0.5)',
        clipPath: 'polygon(0 0, 100% 0, 97% 100%, 3% 100%)',
      }}
      initial={{ y: -50 }}
      animate={{ y: 0 }}
      exit={{ y: -50 }}
      transition={{ duration: 0.25 }}
    >
      ↩ {label} <span className="text-ink/50">· Esc</span>
    </motion.button>
  )
}
