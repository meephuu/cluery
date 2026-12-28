import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { paperStyle } from './textures'

const BUTTON =
  'cursor-pointer rounded-[3px] border-[1.5px] px-4 py-2 font-typewriter text-[16px] outline-none focus-visible:ring-4 focus-visible:ring-[#b98a2f]/60'

/**
 * The game's one way to ask "are you sure?": a slip of paper in the middle of the screen, everything behind it
 * tinted black and out of reach until the player answers. Escape and a click on the tint say no.
 */
export function Alert({
  title,
  children,
  no,
  yes,
  onNo,
  onYes,
}: {
  title: string
  children: ReactNode
  /** What the buttons say: `no` leaves everything as it is, `yes` does it. */
  no: string
  yes: string
  onNo: () => void
  onYes: () => void
}) {
  const reduce = useReducedMotion()
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  // A modal <dialog> lies over the whole window, whatever the camera does to the desk it was asked from. It
  // starts on its first button (`no`) and keeps the keyboard.
  useEffect(() => {
    const d = dialog.current
    d?.showModal()
    return () => d?.close()
  }, [])
  const sayNo = () => {
    // Closed first: while it is up, nothing behind it can take the keyboard back.
    dialog.current?.close()
    onNo()
  }

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      className="m-auto w-[440px] max-w-[calc(100vw-32px)] overflow-visible border-0 bg-transparent p-0 text-ink backdrop:bg-black/65"
      onCancel={(e) => {
        e.preventDefault()
        sayNo()
      }}
      onKeyDown={(e) => {
        // Escape answers the alert only; it doesn't also put down what is behind it.
        if (e.key === 'Escape') e.stopPropagation()
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) sayNo()
      }}
    >
      <motion.div
        className="px-7 py-6 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
        style={paperStyle()}
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      >
        <h2 id={`${id}-title`} className="m-0 font-typewriter text-[23px] leading-tight">
          {title}
        </h2>
        <p id={`${id}-text`} className="m-0 mt-3 font-typed text-[16px] leading-[1.5]">
          {children}
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            className={`${BUTTON} border-ink/40 bg-transparent hover:border-ink/70`}
            onClick={sayNo}
          >
            {no}
          </button>
          <button
            type="button"
            className={`${BUTTON} border-[#9d2a22] bg-[#9d2a22] text-[#f6f1e4] hover:bg-[#852019]`}
            onClick={onYes}
          >
            {yes}
          </button>
        </div>
      </motion.div>
    </dialog>
  )
}
