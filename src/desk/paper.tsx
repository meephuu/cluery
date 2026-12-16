// Shared paper pieces: stamps, manila card, a paper sheet. Everything is CSS and real text.
import type { CSSProperties, ReactNode } from 'react'
import { STAMP_WEAR } from './textures'

/** A rubber stamp: red ink, a border, worn in places. */
export function Stamp({
  children,
  rotate = -6,
  size = 28,
  color = 'var(--color-stamp-red)',
  boxed = true,
  style,
}: {
  children: ReactNode
  rotate?: number
  size?: number
  color?: string
  boxed?: boolean
  style?: CSSProperties
}) {
  return (
    <span
      className="inline-block font-stamp leading-none tracking-[0.08em] uppercase"
      style={{
        color,
        fontSize: size,
        rotate: `${rotate}deg`,
        padding: boxed ? '0.18em 0.4em 0.12em' : undefined,
        border: boxed ? `0.12em solid ${color}` : undefined,
        borderRadius: boxed ? '0.12em' : undefined,
        opacity: 0.85,
        maskImage: STAMP_WEAR,
        maskSize: '300px 120px',
        mixBlendMode: 'multiply',
        ...style,
      }}
    >
      {children}
    </span>
  )
}

/** A steel paper clip, drawn in SVG. */
export function PaperClip({ style }: { style?: CSSProperties }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 70"
      width="24"
      height="70"
      style={{ position: 'absolute', filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,0.4))', ...style }}
    >
      <path
        d="M8 62 V14 a6 6 0 0 1 12 0 V56 a9 9 0 0 1 -18 0 V20"
        fill="none"
        stroke="#b9bcc0"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
