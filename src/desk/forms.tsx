// Pieces of the bureau's printed forms, shared by the case file's papers and the case report.
import { Fragment, type ReactNode } from 'react'
import { BbiSeal } from './BbiSeal'

/** The bureau's letterhead: seal, name and office over a double rule. */
export function Letterhead() {
  return (
    <div className="flex items-center gap-3 border-b-[3px] border-double border-ink/60 pb-3">
      <BbiSeal size={42} className="shrink-0 text-ink/75" />
      <div className="leading-tight">
        <p className="text-[11.5px] font-semibold tracking-[0.16em] uppercase">
          Bellmont Bureau of Investigation
        </p>
        <p className="mt-0.5 text-[10.5px] tracking-[0.06em] text-ink/60">
          Ashbury Office · Major Crimes Division
        </p>
      </div>
    </div>
  )
}

/** Small caps label, as on a printed form. */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`text-[10px] font-semibold tracking-[0.16em] text-ink/55 uppercase ${className}`}
    >
      {children}
    </span>
  )
}

/** A form's field block: labels in one column, values aligned in the next. */
export function Fields({
  rows,
  className = '',
  gap = 'gap-y-1',
}: {
  rows: [string, ReactNode][]
  className?: string
  /** Row spacing; the index card sets none so rows sit on its ruling. */
  gap?: string
}) {
  return (
    <dl className={`grid grid-cols-[124px_1fr] items-baseline ${gap} ${className}`}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>
            <Label>{label}</Label>
          </dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}
