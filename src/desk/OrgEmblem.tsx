import type { ReactNode } from 'react'
import { BbiSeal } from './BbiSeal'

/**
 * Each organisation's emblem in the Records Request directory, drawn like the desktop's app glyphs:
 * one 24-unit grid, 1.5 stroke, square caps. One-off businesses in a case share the storefront.
 */
export function OrgEmblem({ id, size }: { id: string; size: number }) {
  // The bureau: its own seal.
  if (id === 'bbi') {
    return (
      <span aria-hidden className="inline-flex shrink-0">
        <BbiSeal size={size} />
      </span>
    )
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className="shrink-0"
    >
      {EMBLEMS[id] ?? STOREFRONT}
    </svg>
  )
}

/** A shop with an awning: any one-off business. */
const STOREFRONT = (
  <>
    <path d="M3.5 8.5 5 4h14l1.5 4.5" />
    <path d="M3.5 8.5a2.125 2.125 0 0 0 4.25 0 2.125 2.125 0 0 0 4.25 0 2.125 2.125 0 0 0 4.25 0 2.125 2.125 0 0 0 4.25 0" />
    <path d="M5 11v9h14v-9" />
    <path d="M10 20v-5h4v5" />
  </>
)

const EMBLEMS: Record<string, ReactNode> = {
  /** Police: a shield with a star. */
  apd: (
    <>
      <path d="M12 3l7.5 2.75v5.75c0 4.5-3 7.5-7.5 9.5-4.5-2-7.5-5-7.5-9.5V5.75L12 3z" />
      <path
        strokeWidth={1.2}
        strokeLinejoin="round"
        d="M12 8.25l1.1 2.3 2.5.3-1.85 1.7.5 2.5L12 13.8l-2.25 1.25.5-2.5-1.85-1.7 2.5-.3L12 8.25z"
      />
    </>
  ),
  /** Motor registry: a car from the front. */
  'motor-registry': (
    <>
      <path d="M4 16.5v-4.25L6.25 7h11.5L20 12.25v4.25H4z" />
      <path d="M5 12.25h14" />
      <path d="M6 16.5V19h2.5v-2.5M15.5 16.5V19H18v-2.5" />
      <path d="M7 14.5h1.5M15.5 14.5H17" />
    </>
  ),
  /** Civic registry: a town hall with columns. */
  'civic-registry': (
    <>
      <path d="M3 9l9-5 9 5H3z" />
      <path d="M5.5 9v8M10 9v8M14 9v8M18.5 9v8" />
      <path d="M3 17h18v3H3z" />
    </>
  ),
  /** The modern bank: a banknote. */
  'bellmont-national': (
    <>
      <path d="M3 6.75h18v10.5H3z" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.25 10v4M17.75 10v4" />
    </>
  ),
  /** The old private bank: an open ledger. */
  'meridian-trust': (
    <>
      <path d="M12 6.75C10 5.25 7 4.75 3.75 5.25v13c3.25-.5 6.25 0 8.25 1.5 2-1.5 5-2 8.25-1.5v-13C17 4.75 14 5.25 12 6.75z" />
      <path d="M12 6.75v13" />
      <path d="M6.25 9.25h3M6.25 12h3M14.75 9.25h3M14.75 12h3" />
    </>
  ),
  /** The phone company: a mast sending out signal. */
  lyrebird: (
    <>
      <path d="M12 11.25 8.75 20.25M12 11.25l3.25 9M9.75 17.25h4.5" />
      <path d="M9 8.25a4.25 4.25 0 0 1 6 0M6.5 5.75a7.75 7.75 0 0 1 11 0" />
      <circle cx="12" cy="10.75" r="0.75" fill="currentColor" stroke="none" />
    </>
  ),
  /** Parking: the P sign. */
  'parking-authority': (
    <>
      <path d="M4 4h16v16H4z" />
      <path d="M9.5 16.5v-9h3.25a2.5 2.5 0 0 1 0 5H9.5" />
    </>
  ),
  /** Turnpike: a toll booth and its barrier. */
  turnpike: (
    <>
      <path d="M4 9h5v11H4zM3.25 9h6.5" />
      <path d="M9 12.25h11.25v2.5H9" />
      <path d="M13 12.25v2.5M17 12.25v2.5" />
    </>
  ),
  /** Rapid transit: a metro train from the front. */
  art: (
    <>
      <path d="M5.25 4h13.5v12H5.25z" />
      <path d="M7.5 6.75h9v4.5h-9z" />
      <path d="M8 13.75h1M15 13.75h1" />
      <path d="M8.25 16l-2 4M15.75 16l2 4" />
    </>
  ),
  /** The hotel: a bed, from the side. */
  halcyon: (
    <>
      <path d="M3.5 6.5v13" />
      <path d="M3.5 16.25h17v3.25" />
      <path d="M9 16.25V12h8.75a2.75 2.75 0 0 1 2.75 2.75v1.5" />
      <path d="M5.5 12.75h1.75v1.75H5.5z" />
    </>
  ),
}
