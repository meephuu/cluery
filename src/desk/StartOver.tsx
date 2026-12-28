import { useEffect, useRef } from 'react'
import { paperStyle } from './textures'

/** A slip laid over the case's papers, asking before everything the player did on the case is thrown away. */
export function StartOverSlip({
  title,
  onKeep,
  onStartOver,
}: {
  title: string
  onKeep: () => void
  onStartOver: () => void
}) {
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => keep.current?.focus({ preventScroll: true }), [])
  const button =
    'cursor-pointer rounded-[3px] border-[1.5px] px-4 py-2 font-typewriter text-[15px] outline-none focus-visible:ring-4 focus-visible:ring-amber-200/70'
  return (
    <div
      role="alertdialog"
      aria-labelledby="start-over-title"
      aria-describedby="start-over-text"
      className="absolute top-[210px] left-1/2 w-[400px] -translate-x-1/2 rotate-[-1.5deg] px-7 py-6 text-ink shadow-[12px_18px_30px_rgba(6,3,1,0.55)]"
      style={{ ...paperStyle(), zIndex: 8 }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        // Puts away only the slip, not the whole case file.
        e.stopPropagation()
        onKeep()
      }}
    >
      <h2 id="start-over-title" className="m-0 font-typewriter text-[21px] leading-tight">
        Start this case over?
      </h2>
      <p id="start-over-text" className="m-0 mt-3 font-typed text-[15px] leading-[1.5]">
        Everything you did on {title} goes in the bin: tables, warrants, queries and your report.
        You can’t get it back.
      </p>
      <div className="mt-5 flex justify-end gap-3">
        <button
          ref={keep}
          type="button"
          className={`${button} border-ink/40 bg-transparent hover:border-ink/70`}
          onClick={onKeep}
        >
          Keep it
        </button>
        <button
          type="button"
          className={`${button} border-[#9d2a22] bg-[#9d2a22] text-[#f6f1e4] hover:bg-[#852019]`}
          onClick={onStartOver}
        >
          Start over
        </button>
      </div>
    </div>
  )
}
