import { AnimatePresence, motion } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import type { CaseSource } from '../case/types'
import { checkpointFor, useInvestigation, type TableRequest } from '../investigation/investigation'
import type { DesktopState } from './desktopState'
import { OrgEmblem } from './OrgEmblem'
import { WarrantApplication } from './WarrantApplication'

/**
 * Records Request: the bureau's directory of the organisations in the case. Pick one on the left, see
 * its tables on the right and request them one at a time. Received tables go into the case database.
 * Sources that need a warrant are listed but sealed: the player applies to the court for the warrant,
 * answering the case's checkpoint question (WarrantApplication).
 * On the desk hologram it is only a picture (`live` false): same layout, no controls.
 */
export function RecordsRequest({ live, state }: { live: boolean; state: DesktopState }) {
  const { bundle, requests, isLocked } = useInvestigation()
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  if (!bundle) {
    return (
      <div className="flex flex-1 flex-col justify-center px-10">
        <p className="text-[19px] leading-snug font-semibold">No open case.</p>
        <p className="mt-2 max-w-[44ch] text-[14px] leading-[1.55] text-[#f3f5f7]/70">
          The directory lists the organisations tied to a case. Open today’s case file on the desk.
        </p>
      </div>
    )
  }

  const sources = bundle.sources
  const selected = sources.find((s) => s.id === state.recordsSource) ?? sources[0]
  const applying = live
    ? bundle.objectives.find((o) => o.id === state.warrantOpen && o.unlocks.length > 0)
    : undefined

  const onListKey = (index: number, e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = sources[(index + step + sources.length) % sources.length]
    state.setRecordsSource(next.id)
    tabRefs.current[next.id]?.focus()
  }

  return (
    <div className="relative grid min-h-0 flex-1 grid-cols-[268px_1fr]">
      {/* The directory. */}
      <div className="flex min-h-0 flex-col border-r border-[#f3f5f7]/12 bg-[#0a0b0d]">
        <p className="px-4 pt-4 pb-2 font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
          ORGANISATIONS · {sources.length}
        </p>
        <div
          role={live ? 'tablist' : undefined}
          aria-orientation={live ? 'vertical' : undefined}
          aria-label={live ? 'Organisations' : undefined}
          className="flex min-h-0 flex-col overflow-y-auto pb-3 [scrollbar-color:rgba(243,245,247,0.22)_transparent] [scrollbar-width:thin]"
        >
          {sources.map((source, i) => {
            const isSelected = source.id === selected.id
            const body = (
              <>
                <span
                  aria-hidden
                  className="absolute inset-y-1.5 left-0 w-[3px]"
                  style={{ background: isSelected ? '#f2c27b' : 'transparent' }}
                />
                <span className={isSelected ? 'text-[#f2c27b]' : 'text-[#f3f5f7]/70'}>
                  <OrgEmblem id={source.id} size={22} />
                </span>
                <span className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-[13.5px] leading-[1.3] font-medium text-[#f3f5f7]">
                    {source.name}
                  </span>
                  <SourceLine
                    onFile={source.onFile}
                    locked={isLocked(source)}
                    received={countReceived(source, requests)}
                    total={source.tables.length}
                  />
                </span>
              </>
            )
            const className = `relative flex w-full items-start gap-3 border-0 py-2.5 pr-3 pl-4 text-left text-inherit ${
              isSelected ? 'bg-[#f3f5f7]/[0.08]' : 'bg-transparent'
            }`
            return live ? (
              <button
                key={source.id}
                ref={(el) => {
                  tabRefs.current[source.id] = el
                }}
                type="button"
                role="tab"
                id={`records-tab-${source.id}`}
                aria-selected={isSelected}
                aria-controls="records-panel"
                tabIndex={isSelected ? 0 : -1}
                className={`${className} cursor-default outline-none hover:bg-[#f3f5f7]/[0.06] focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#f3f5f7]/70`}
                onClick={() => state.setRecordsSource(source.id)}
                onKeyDown={(e) => onListKey(i, e)}
              >
                {body}
              </button>
            ) : (
              <div key={source.id} className={className}>
                {body}
              </div>
            )
          })}
        </div>
      </div>

      {/* The chosen organisation. */}
      <SourcePanel source={selected} live={live} state={state} />

      <AnimatePresence>
        {applying && (
          <WarrantApplication
            key={applying.id}
            bundle={bundle}
            objective={applying}
            state={state}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function countReceived(source: CaseSource, requests: Partial<Record<string, TableRequest>>) {
  return source.tables.filter((t) => requests[t.name]?.status === 'received').length
}

function SourceLine({
  onFile,
  locked,
  received,
  total,
}: {
  onFile: boolean
  locked: boolean
  received: number
  total: number
}) {
  const tables = `${total} table${total === 1 ? '' : 's'}`
  if (onFile) {
    return (
      <span className="font-mono text-[10.5px] tracking-[0.12em] text-[#b4a8f5]">
        YOUR AGENCY · {tables.toUpperCase()}
      </span>
    )
  }
  if (locked) {
    return (
      <span className="flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[#f29a8a]">
        <LockGlyph size={10} />
        WARRANT REQUIRED
      </span>
    )
  }
  return (
    <span className="font-mono text-[11px] text-[#f3f5f7]/50">
      {received ? `${received} of ${tables} received` : tables}
    </span>
  )
}

function SourcePanel({
  source,
  live,
  state,
}: {
  source: CaseSource
  live: boolean
  state: DesktopState
}) {
  const { bundle, requests, isLocked, request, filingMs, checkpoints } = useInvestigation()
  const locked = isLocked(source)
  const checkpoint = checkpointFor(bundle, source)
  const granted = checkpoint && checkpoints[checkpoint.id]?.status === 'granted'

  return (
    <div
      role={live ? 'tabpanel' : undefined}
      id={live ? 'records-panel' : undefined}
      aria-labelledby={live ? `records-tab-${source.id}` : undefined}
      className="flex min-h-0 flex-col overflow-y-auto px-7 pt-5 pb-4"
    >
      <div className="flex items-center gap-3.5">
        <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center border border-[#f3f5f7]/20 bg-[#121417] text-[#f3f5f7]/90">
          <OrgEmblem id={source.id} size={28} />
        </span>
        <h3 className="m-0 text-[19px] leading-snug font-semibold text-balance">{source.name}</h3>
      </div>
      <p className="mt-3 max-w-[52ch] text-[13.5px] leading-[1.55] text-[#f3f5f7]/70">
        {source.blurb}
      </p>

      {locked && (
        <div className="mt-4 flex gap-3 border border-[#f29a8a]/45 bg-[#f29a8a]/[0.07] px-3.5 py-2.5">
          <span className="mt-[2px] text-[#f29a8a]">
            <LockGlyph size={14} />
          </span>
          <div>
            <p className="m-0 font-mono text-[11px] tracking-[0.16em] text-[#f29a8a]">
              WARRANT REQUIRED
            </p>
            <p className="m-0 mt-1 text-[13px] leading-[1.5] text-[#f3f5f7]/75">
              These records are protected. Apply to the court with your grounds, and the warrant
              comes through.
            </p>
            {checkpoint && (
              <span className="mt-2.5 inline-block">
                <Control
                  live={live}
                  label={`Apply for a warrant for ${source.name}`}
                  onClick={() => state.setWarrantOpen(checkpoint.id)}
                >
                  Apply for a warrant
                </Control>
              </span>
            )}
          </div>
        </div>
      )}

      {granted && (
        <p className="mt-4 flex items-center gap-2 font-mono text-[11.5px] text-[#f2c27b]">
          <CheckGlyph />
          WARRANT GRANTED · Judge’s order on file
        </p>
      )}

      <table className="mt-5 w-full border-collapse text-left">
        <thead>
          <tr className="font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
            <th className="border-b border-[#f3f5f7]/12 pb-2 font-normal">TABLE</th>
            <th className="border-b border-[#f3f5f7]/12 pb-2 text-right font-normal">STATUS</th>
          </tr>
        </thead>
        <tbody aria-live={live ? 'polite' : undefined}>
          {source.tables.map((table) => (
            <tr key={table.name} className="border-b border-[#f3f5f7]/[0.07]">
              <td
                className={`py-2.5 font-mono text-[13px] ${locked ? 'text-[#f3f5f7]/40' : 'text-[#f3f5f7]'}`}
              >
                {table.name}
              </td>
              <td className="py-2 text-right">
                <TableStatus
                  name={table.name}
                  onFile={source.onFile}
                  locked={locked}
                  live={live}
                  filingMs={filingMs}
                  state={requests[table.name]}
                  onRequest={() => request(source.id, table.name)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-auto pt-5 font-mono text-[11px] leading-[1.6] text-[#f3f5f7]/45">
        {source.onFile
          ? 'The bureau’s files are already in your case database. Question them in the Query Terminal.'
          : 'Received tables go straight into your case database. Question them in the Query Terminal.'}
      </p>
    </div>
  )
}

function TableStatus({
  name,
  onFile,
  locked,
  live,
  filingMs,
  state,
  onRequest,
}: {
  name: string
  /** The bureau's own file: never requested, only opened. */
  onFile: boolean
  locked: boolean
  live: boolean
  filingMs: number
  state: TableRequest | undefined
  onRequest: () => void
}) {
  if (onFile) {
    const rows =
      state?.status === 'received'
        ? ` · ${state.rowCount.toLocaleString('en-GB')} row${state.rowCount === 1 ? '' : 's'}`
        : ''
    if (state?.status === 'filing') {
      return <span className="font-mono text-[11.5px] text-[#b4a8f5]/70">Opening file…</span>
    }
    if (state?.status === 'failed') {
      return (
        <span className="font-mono text-[11.5px] text-[#f29a8a]" title={state.message}>
          File unavailable
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#b4a8f5]">
        <CheckGlyph />
        On file{rows}
      </span>
    )
  }
  if (locked) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#f3f5f7]/40">
        <LockGlyph size={11} />
        Sealed
      </span>
    )
  }
  if (state?.status === 'filing') {
    return (
      <span className="inline-flex flex-col items-end gap-1.5 font-mono text-[11.5px] text-[#f2c27b]">
        Filing request…
        <span aria-hidden className="block h-[2px] w-[112px] bg-[#f2c27b]/20">
          <motion.span
            className="block h-full origin-left bg-[#f2c27b]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: filingMs / 1000, ease: 'linear' }}
          />
        </span>
      </span>
    )
  }
  if (state?.status === 'received') {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-[#f3f5f7]/85">
        <CheckGlyph />
        Received · {state.rowCount.toLocaleString('en-GB')} row{state.rowCount === 1 ? '' : 's'}
      </span>
    )
  }
  const failed = state?.status === 'failed'
  return (
    <span className="inline-flex items-center gap-3">
      {failed && (
        <span className="font-mono text-[11.5px] text-[#f29a8a]" title={state.message}>
          Request bounced
        </span>
      )}
      <Control
        live={live}
        label={`${failed ? 'Retry request for' : 'Request'} ${name}`}
        onClick={onRequest}
      >
        {failed ? 'Retry' : 'Request'}
      </Control>
    </span>
  )
}

/** A small square button; on the hologram, a picture of one. */
function Control({
  live,
  label,
  onClick,
  children,
}: {
  live: boolean
  label: string
  onClick: () => void
  children: ReactNode
}) {
  const className =
    'inline-flex h-[26px] items-center border border-[#f3f5f7]/35 bg-transparent px-3 text-[12px] font-medium text-[#f3f5f7]'
  if (!live) return <span className={className}>{children}</span>
  return (
    <button
      type="button"
      aria-label={label}
      className={`${className} cursor-default rounded-[1px] outline-none hover:border-[#f3f5f7] hover:bg-[#f3f5f7] hover:text-[#0b0c0e] focus-visible:border-[#f3f5f7] focus-visible:bg-[#f3f5f7] focus-visible:text-[#0b0c0e]`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function LockGlyph({ size }: { size: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      className="shrink-0"
    >
      <path d="M2.5 5.5h7v5h-7z" />
      <path d="M4 5.5V3.75a2 2 0 0 1 4 0V5.5" />
    </svg>
  )
}

function CheckGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={11}
      height={11}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      className="shrink-0"
    >
      <path d="m2 6.25 2.5 2.5L10 3.25" />
    </svg>
  )
}
