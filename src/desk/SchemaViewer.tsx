import { useRef } from 'react'
import { useInvestigation, type ReceivedTable, SAMPLE_ROWS } from '../investigation/investigation'
import type { DesktopState } from './desktopState'
import { ResultGrid } from './ResultGrid'

/**
 * Schema Viewer: the tables you've received, grouped by organisation. Pick one to see its columns and
 * types, which other tables share a column name (a possible join), and its first rows.
 * On the desk hologram it is only a picture (`live` false): same layout, no controls.
 */
export function SchemaViewer({ live, state }: { live: boolean; state: DesktopState }) {
  const { bundle, requests } = useInvestigation()
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  if (!bundle) {
    return (
      <Notice title="No open case.">
        Open today’s case file on the desk, then request the records you need.
      </Notice>
    )
  }

  // Received tables in directory order, grouped by the organisation that sent them.
  const groups = bundle.sources
    .map((source) => ({
      source,
      tables: source.tables.flatMap((t) => {
        const request = requests[t.name]
        return request?.status === 'received' ? [{ name: t.name, table: request }] : []
      }),
    }))
    .filter((g) => g.tables.length > 0)
  const received = groups.flatMap((g) => g.tables.map((t) => ({ ...t, sourceName: g.source.name })))

  const opening = Object.values(requests).some((r) => r?.status === 'filing')
  if (received.length === 0 && opening) {
    return <Notice title="Opening the files…">The bureau’s records are coming up on screen.</Notice>
  }
  if (received.length === 0) {
    return (
      <Notice title="No records on file yet.">
        Request tables in Records Request and they show up here, column by column.
        <span className="mt-5 block">
          {live ? (
            <button
              type="button"
              className="inline-flex h-[30px] cursor-default items-center gap-2 rounded-[1px] border border-[#f3f5f7]/35 bg-transparent px-3.5 text-[12.5px] font-medium text-[#f3f5f7] outline-none hover:border-[#f3f5f7] hover:bg-[#f3f5f7] hover:text-[#0b0c0e] focus-visible:border-[#f3f5f7] focus-visible:bg-[#f3f5f7] focus-visible:text-[#0b0c0e]"
              onClick={() => state.open('records')}
            >
              Open Records Request
            </button>
          ) : (
            <span className="inline-flex h-[30px] items-center border border-[#f3f5f7]/35 px-3.5 text-[12.5px] font-medium">
              Open Records Request
            </span>
          )}
        </span>
      </Notice>
    )
  }

  const selected = received.find((t) => t.name === state.schemaTable) ?? received[0]

  const onListKey = (index: number, e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = received[(index + step + received.length) % received.length]
    state.setSchemaTable(next.name)
    tabRefs.current[next.name]?.focus()
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[236px_1fr]">
      {/* The tables on file. */}
      <div className="flex min-h-0 flex-col border-r border-[#f3f5f7]/12 bg-[#0a0b0d]">
        <p className="px-4 pt-4 pb-1 font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
          ON FILE · {received.length}
        </p>
        <div
          role={live ? 'tablist' : undefined}
          aria-orientation={live ? 'vertical' : undefined}
          aria-label={live ? 'Tables on file' : undefined}
          className="flex min-h-0 flex-col overflow-y-auto pb-3 [scrollbar-color:rgba(243,245,247,0.22)_transparent] [scrollbar-width:thin]"
        >
          {groups.map((group) => (
            <div key={group.source.id} className="flex flex-col">
              <p className="mt-2 px-4 pt-1 pb-1 text-[11px] font-medium text-[#f3f5f7]/50">
                {group.source.name}
              </p>
              {group.tables.map(({ name, table }) => {
                const index = received.findIndex((t) => t.name === name)
                const isSelected = name === selected.name
                const body = (
                  <>
                    <span
                      aria-hidden
                      className="absolute inset-y-1 left-0 w-[3px]"
                      style={{ background: isSelected ? '#b4a8f5' : 'transparent' }}
                    />
                    <span className="truncate font-mono text-[12.5px] text-[#f3f5f7]">{name}</span>
                    <span className="ml-auto shrink-0 font-mono text-[11px] text-[#f3f5f7]/45 tabular-nums">
                      {table.rowCount.toLocaleString('en-GB')}
                    </span>
                  </>
                )
                const className = `relative flex w-full items-center gap-2 border-0 py-1.5 pr-3 pl-6 text-left text-inherit ${
                  isSelected ? 'bg-[#f3f5f7]/[0.08]' : 'bg-transparent'
                }`
                return live ? (
                  <button
                    key={name}
                    ref={(el) => {
                      tabRefs.current[name] = el
                    }}
                    type="button"
                    role="tab"
                    id={`schema-tab-${name}`}
                    aria-selected={isSelected}
                    aria-controls="schema-panel"
                    tabIndex={isSelected ? 0 : -1}
                    className={`${className} cursor-default outline-none hover:bg-[#f3f5f7]/[0.06] focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#f3f5f7]/70`}
                    onClick={() => state.setSchemaTable(name)}
                    onKeyDown={(e) => onListKey(index, e)}
                  >
                    {body}
                  </button>
                ) : (
                  <div key={name} className={className}>
                    {body}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* The chosen table. */}
      <TablePanel
        name={selected.name}
        sourceName={selected.sourceName}
        table={selected.table}
        others={received.filter((t) => t.name !== selected.name)}
        live={live}
      />
    </div>
  )
}

function TablePanel({
  name,
  sourceName,
  table,
  others,
  live,
}: {
  name: string
  sourceName: string
  table: ReceivedTable
  others: { name: string; table: ReceivedTable }[]
  live: boolean
}) {
  /** Other received tables with a column of the same name: a possible join. Ids never join across. */
  const alsoIn = (column: string) =>
    column === 'id'
      ? []
      : others.filter((o) => o.table.columns.some((c) => c.name === column)).map((o) => o.name)

  return (
    <div
      role={live ? 'tabpanel' : undefined}
      id={live ? 'schema-panel' : undefined}
      aria-labelledby={live ? `schema-tab-${name}` : undefined}
      className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-7 pt-5 pb-5 [scrollbar-color:rgba(243,245,247,0.22)_transparent] [scrollbar-width:thin]"
    >
      <h3 className="m-0 font-mono text-[19px] leading-snug font-semibold">{name}</h3>
      <p className="mt-1 text-[13px] text-[#f3f5f7]/60">
        {sourceName} · {table.rowCount.toLocaleString('en-GB')} row{table.rowCount === 1 ? '' : 's'}
      </p>

      <table className="mt-4 w-full border-collapse text-left">
        <thead>
          <tr className="font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
            <th className="w-[34%] border-b border-[#f3f5f7]/12 pb-2 font-normal">COLUMN</th>
            <th className="w-[16%] border-b border-[#f3f5f7]/12 pb-2 font-normal">TYPE</th>
            <th className="border-b border-[#f3f5f7]/12 pb-2 font-normal">NOTES</th>
          </tr>
        </thead>
        <tbody>
          {table.columns.map((column) => {
            const shared = alsoIn(column.name)
            return (
              <tr key={column.name} className="border-b border-[#f3f5f7]/[0.07] align-top">
                <td className="py-1.5 pr-3 font-mono text-[12.5px] text-[#f3f5f7]">
                  {column.name}
                </td>
                <td className="py-1.5 pr-3 font-mono text-[12px] text-[#f3f5f7]/60">
                  {column.type || '—'}
                </td>
                <td className="py-1.5 text-[12px] leading-[1.45]">
                  {column.primaryKey && (
                    <span className="mr-2 inline-block border border-[#f2c27b]/50 px-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[#f2c27b]">
                      KEY
                    </span>
                  )}
                  {shared.length > 0 && (
                    <span className="text-[#b4a8f5]">
                      also in <span className="font-mono text-[11.5px]">{shared.join(', ')}</span>
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className="mt-5 mb-2 font-mono text-[10.5px] tracking-[0.22em] text-[#f3f5f7]/45">
        FIRST {Math.min(SAMPLE_ROWS, table.rowCount)} ROWS
      </p>
      {/* Full height: the panel scrolls, the five rows never squeeze. */}
      <div className="shrink-0">
        <ResultGrid
          columns={table.columns.map((c) => c.name)}
          rows={table.sample}
          label={`First rows of ${name}`}
        />
      </div>
      <p className="mt-auto pt-4 font-mono text-[11px] leading-[1.6] text-[#f3f5f7]/45">
        The whole table is in your case database. Question it in the Query Terminal.
      </p>
    </div>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col justify-center px-10">
      <p className="m-0 text-[19px] leading-snug font-semibold">{title}</p>
      <p className="m-0 mt-2 max-w-[46ch] text-[14px] leading-[1.55] text-[#f3f5f7]/70">
        {children}
      </p>
    </div>
  )
}
