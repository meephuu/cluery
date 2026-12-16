import { useId } from 'react'

/** The Bellmont Bureau of Investigation seal. Our own design; colour follows `currentColor`. */
export function BbiSeal({ size = 120, className }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Seal of the Bellmont Bureau of Investigation"
    >
      <defs>
        <path id={`${id}-top`} d="M 30 100 A 70 70 0 0 1 170 100" />
        <path id={`${id}-bottom`} d="M 22 100 A 78 78 0 0 0 178 100" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="4" />
        <circle cx="100" cy="100" r="88" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="58" strokeWidth="2.5" />
      </g>
      <g fill="currentColor" fontFamily="'Black Ops One', Impact, sans-serif" letterSpacing="2">
        <text fontSize="15">
          <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
            BELLMONT BUREAU
          </textPath>
        </text>
        <text fontSize="14">
          <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle">
            · OF INVESTIGATION ·
          </textPath>
        </text>
        {/* Five-point star behind the initials. */}
        <path
          d="M100 52 L111 86 L147 86 L118 107 L129 141 L100 120 L71 141 L82 107 L53 86 L89 86 Z"
          opacity="0.22"
        />
        <text x="100" y="113" fontSize="34" textAnchor="middle" letterSpacing="1">
          BBI
        </text>
      </g>
    </svg>
  )
}
