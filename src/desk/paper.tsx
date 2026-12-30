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

/**
 * A round rubber stamp: a double ring with the bureau's name around it (split over the top and bottom) and one word on a band across the
 * middle. `size` is its diameter in pixels. Real text, set on SVG paths.
 */
export function RoundStamp({
  children,
  rotate = -12,
  size = 120,
  color = 'var(--color-stamp-red)',
  top = 'Bellmont Bureau',
  bottom = 'of Investigation',
  style,
}: {
  children: string
  rotate?: number
  size?: number
  color?: string
  top?: string
  bottom?: string
  style?: CSSProperties
}) {
  const fit = Math.min(1, 6 / children.length)
  // Two arcs for the ring text: over the top left to right, and under the bottom left to right.
  const id = `stamp-${top.length}-${bottom.length}-${children}`.replace(/\W/g, '')
  return (
    <span
      className="inline-block align-middle"
      style={{
        width: size,
        height: size,
        rotate: `${rotate}deg`,
        color,
        opacity: 0.85,
        maskImage: STAMP_WEAR,
        maskSize: '300px 120px',
        mixBlendMode: 'multiply',
        ...style,
      }}
    >
      <svg
        viewBox="0 0 200 200"
        width="100%"
        height="100%"
        fill="none"
        stroke="currentColor"
        className="block overflow-visible font-stamp uppercase"
      >
        <defs>
          <path id={`${id}-top`} d="M 30 100 A 70 70 0 0 1 170 100" />
          <path id={`${id}-bottom`} d="M 22 100 A 78 78 0 0 0 178 100" />
          {/* The rings and their text stop at the band, as on a real stamp. */}
          <mask
            id={`${id}-band`}
            maskUnits="userSpaceOnUse"
            x="-10"
            y="-10"
            width="220"
            height="220"
          >
            <rect x="-10" y="-10" width="220" height="220" fill="white" />
            <rect x="2" y="76" width="196" height="48" fill="black" />
          </mask>
        </defs>

        <g mask={`url(#${id}-band)`}>
          <circle cx="100" cy="100" r="95" strokeWidth="6" />
          <circle cx="100" cy="100" r="86" strokeWidth="2" />
          <circle cx="100" cy="100" r="54" strokeWidth="2" />
          <g fill="currentColor" stroke="none" letterSpacing="1">
            <text fontSize="12.5" textAnchor="middle">
              <textPath href={`#${id}-top`} startOffset="50%">
                {top}
              </textPath>
            </text>
            <text fontSize="12.5" textAnchor="middle">
              <textPath href={`#${id}-bottom`} startOffset="50%">
                {bottom}
              </textPath>
            </text>
          </g>
        </g>

        {/* The band across the middle, a little wider than the stamp. */}
        <rect x="5" y="79" width="190" height="42" strokeWidth="5" />
        <text
          x="100"
          // A word longer than CLOSED is set smaller, to stay inside the band.
          y={100 + 12 * fit}
          fontSize={34 * fit}
          textAnchor="middle"
          fill="currentColor"
          stroke="none"
          letterSpacing={3 * fit}
        >
          {children}
        </text>
      </svg>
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
