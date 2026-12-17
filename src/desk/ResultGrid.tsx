import type { SqlValue } from '../sql'

/**
 * Rows from the case database as a grid: monospace, a sticky header, numbers to the right, NULL shown
 * as NULL, long text cut short (the full value is in the tooltip). Scrolls both ways inside its box.
 * The Schema Viewer shows sample rows with it; the Query Terminal will show results with it.
 */
export function ResultGrid({
  columns,
  rows,
  label,
}: {
  columns: string[]
  rows: SqlValue[][]
  /** Names the grid for screen readers, e.g. "First rows of vehicles". */
  label?: string
}) {
  return (
    <div className="max-h-full min-w-0 overflow-auto border border-[#f3f5f7]/12 [scrollbar-color:rgba(243,245,247,0.22)_transparent] [scrollbar-width:thin]">
      <table aria-label={label} className="w-max min-w-full border-collapse font-mono text-[12px]">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="sticky top-0 border-r border-b border-[#f3f5f7]/12 bg-[#16181b] px-2.5 py-1.5 text-left font-medium whitespace-nowrap text-[#f3f5f7]/60 last:border-r-0"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length || 1} className="px-2.5 py-2 text-[#f3f5f7]/45">
                No rows.
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={i} className="even:bg-[#f3f5f7]/[0.025]">
                {row.map((value, j) => (
                  <Cell key={j} value={value} />
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function Cell({ value }: { value: SqlValue }) {
  const base =
    'max-w-[30ch] overflow-hidden border-r border-[#f3f5f7]/[0.07] px-2.5 py-1.5 text-ellipsis whitespace-nowrap last:border-r-0'
  if (value === null) {
    return <td className={`${base} text-[#f3f5f7]/30 italic`}>NULL</td>
  }
  if (value instanceof Uint8Array) {
    return <td className={`${base} text-[#f3f5f7]/45`}>{`<blob, ${value.length} bytes>`}</td>
  }
  const text = String(value)
  return (
    <td
      className={`${base} ${typeof value === 'number' ? 'text-right tabular-nums' : ''} text-[#f3f5f7]/90`}
      title={text.length > 30 ? text : undefined}
    >
      {text}
    </td>
  )
}
