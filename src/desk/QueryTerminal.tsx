import { Component, lazy, Suspense, useCallback, useMemo, useRef, type ReactNode } from 'react'
import { useInvestigation } from '../investigation/investigation'
import { SqlError, type QueryResult, type SqlErrorKind } from '../sql'
import { completionSchema } from './completion'
import type { DesktopState } from './desktopState'
import { ResultGrid } from './ResultGrid'

// CodeMirror comes down with the terminal, not with the desk.
const SqlEditor = lazy(() => import('./SqlEditor'))

const EDITOR_HEIGHT = 188

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const RUN_KEYS = isMac ? '⌘ ↵' : 'Ctrl ↵'

/**
 * Query Terminal: a SQL editor above, the results below. Runs against the case database, which holds the
 * bureau's files and every table received. Changes the player makes stay until "Restore tables".
 * On the desk hologram it is only a picture (`live` false): the same text and results, no controls.
 */
export function QueryTerminal({ live, state }: { live: boolean; state: DesktopState }) {
  const { bundle, requests, sql } = useInvestigation()
  const { queryText, setQueryText, queryRun, setQueryRun } = state
  const schema = useMemo(() => completionSchema(bundle, requests), [bundle, requests])
  /** Only the latest run may show its result. */
  const latest = useRef(0)

  const run = useCallback(
    (text: string) => {
      if (!text.trim()) return
      const id = ++latest.current
      setQueryRun({ status: 'running' })
      sql()
        .query(text)
        .then((result) => {
          if (id === latest.current) setQueryRun({ status: 'done', result })
        })
        .catch((error: unknown) => {
          if (id !== latest.current) return
          const kind: SqlErrorKind = error instanceof SqlError ? error.kind : 'engine'
          const message = error instanceof Error ? error.message : String(error)
          setQueryRun({ status: 'failed', kind, message })
        })
    },
    [sql, setQueryRun],
  )

  const restore = useCallback(() => {
    const id = ++latest.current
    sql()
      .restore()
      .then(() => {
        if (id === latest.current) setQueryRun({ status: 'restored' })
      })
      .catch((error: unknown) => {
        if (id !== latest.current) return
        setQueryRun({ status: 'failed', kind: 'engine', message: String(error) })
      })
  }, [sql, setQueryRun])

  if (!bundle) {
    return (
      <div className="flex flex-1 flex-col justify-center px-10">
        <p className="m-0 text-[19px] leading-snug font-semibold">No open case.</p>
        <p className="m-0 mt-2 max-w-[46ch] text-[14px] leading-[1.55] text-[#f3f5f7]/70">
          Open today’s case file on the desk, then question its records here.
        </p>
      </div>
    )
  }

  const picture = <EditorPicture text={queryText} />

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Toolbar */}
      <div className="flex h-[44px] shrink-0 items-center gap-3 border-b border-[#f3f5f7]/12 px-3">
        <Control live={live} primary label="Run query" onClick={() => run(queryText)}>
          <RunGlyph />
          Run
          <span className="font-mono text-[11px] opacity-60">{RUN_KEYS}</span>
        </Control>
        <span className="font-mono text-[11px] text-[#f3f5f7]/45">SQLite · case database</span>
        <span className="ml-auto">
          <Control
            live={live}
            label="Restore tables"
            title="Undo your changes: back to the records as they were handed over."
            onClick={restore}
          >
            Restore tables
          </Control>
        </span>
      </div>

      {/* Editor */}
      <div
        className="shrink-0 border-b border-[#f3f5f7]/12 bg-[#0a0b0c]"
        style={{ height: EDITOR_HEIGHT }}
      >
        {live ? (
          <EditorBoundary
            fallback={<PlainEditor value={queryText} onChange={setQueryText} onRun={run} />}
          >
            <Suspense fallback={picture}>
              <SqlEditor
                value={queryText}
                schema={schema}
                label="SQL query"
                onChange={setQueryText}
                onRun={run}
              />
            </Suspense>
          </EditorBoundary>
        ) : (
          picture
        )}
      </div>

      {/* Results */}
      <section
        aria-label="Results"
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-2.5 px-4 pt-3 pb-4 select-text"
      >
        <Results run={queryRun} />
      </section>
    </div>
  )
}

function Results({ run }: { run: DesktopState['queryRun'] }) {
  if (!run) {
    return (
      <p className="m-0 font-mono text-[12px] text-[#f3f5f7]/45">
        Write a query and run it. Results show up here.
      </p>
    )
  }
  if (run.status === 'running') {
    return <p className="m-0 font-mono text-[12px] text-[#f2c27b]">Running…</p>
  }
  if (run.status === 'restored') {
    return (
      <p className="m-0 font-mono text-[12px] text-[#f3f5f7]/70">
        Tables restored: back to the records as they were handed over.
      </p>
    )
  }
  if (run.status === 'failed') {
    const heading = { sql: 'ERROR', timeout: 'STOPPED', engine: 'ENGINE FAILURE' }[run.kind]
    return (
      <div role="alert" className="border-l-2 border-[#f29a8a] bg-[#f29a8a]/[0.07] px-3 py-2.5">
        <p className="m-0 font-mono text-[10.5px] tracking-[0.14em] text-[#f29a8a]">{heading}</p>
        <p className="m-0 mt-1 font-mono text-[12.5px] leading-[1.5] whitespace-pre-wrap text-[#f3f5f7]/90">
          {run.message}
        </p>
      </div>
    )
  }
  return <Done result={run.result} />
}

function Done({ result }: { result: QueryResult }) {
  const shown = result.results.findLast((r) => r.columns.length > 0) ?? result.results.at(-1)
  const ms = `${Math.round(result.durationMs).toLocaleString('en-GB')} ms`
  const wrote = result.results.some((r) => !/^(select|with|explain|pragma|values)\b/i.test(r.sql))
  const note = wrote && (
    <span className="text-[#f2c27b]/80"> · Changes stay until you restore the tables.</span>
  )

  if (!shown) {
    return <p className="m-0 font-mono text-[12px] text-[#f3f5f7]/45">Nothing to run.</p>
  }
  if (shown.columns.length === 0) {
    const changed = result.results.reduce((n, r) => n + r.rowsModified, 0)
    return (
      <p className="m-0 font-mono text-[12px] text-[#f3f5f7]/70">
        Done · {plural(changed, 'row')} changed · {ms}
        {note}
      </p>
    )
  }
  const count = shown.truncated
    ? `Showing the first ${shown.rows.length.toLocaleString('en-GB')} of ${plural(shown.rowCount, 'row')}`
    : plural(shown.rowCount, 'row')
  return (
    <>
      <p className="m-0 shrink-0 font-mono text-[12px] text-[#f3f5f7]/70">
        {count} · {ms}
        {note}
      </p>
      <div className="flex min-h-0 flex-1 flex-col">
        <ResultGrid columns={shown.columns} rows={shown.rows} label="Query results" />
      </div>
    </>
  )
}

const plural = (n: number, word: string) =>
  `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`

/** The query as text: on the hologram, and while the editor loads. Lined up with the editor. */
function EditorPicture({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="flex h-full overflow-hidden font-mono text-[13px] leading-[1.6]">
      <div
        aria-hidden
        className="shrink-0 border-r border-[#f3f5f7]/[0.08] py-[10px] pr-[10px] pl-[14px] text-right text-[#f3f5f7]/28"
        style={{ minWidth: 34 + 24 }}
      >
        {lines.map((_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <pre className="m-0 flex-1 py-[10px] pr-[14px] pl-[10px] font-[inherit] whitespace-pre text-[#f3f5f7]">
        {text}
      </pre>
    </div>
  )
}

/** If the editor's code can't be fetched (a dropped connection, a new deploy), the terminal still works. */
class EditorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** A plain text box in place of the editor: no colours or suggestions, Ctrl/Cmd+Enter still runs. */
function PlainEditor({
  value,
  onChange,
  onRun,
}: {
  value: string
  onChange: (text: string) => void
  onRun: (text: string) => void
}) {
  return (
    <textarea
      aria-label="SQL query"
      spellCheck={false}
      value={value}
      className="block h-full w-full resize-none border-0 bg-transparent px-[14px] py-[10px] font-mono text-[13px] leading-[1.6] text-[#f3f5f7] outline-none select-text"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          onRun(e.currentTarget.value)
        }
      }}
    />
  )
}

/** A toolbar button; on the hologram, a picture of one. */
function Control({
  live,
  primary = false,
  label,
  title,
  onClick,
  children,
}: {
  live: boolean
  primary?: boolean
  label: string
  title?: string
  onClick: () => void
  children: ReactNode
}) {
  const look = primary
    ? 'border-[#f3f5f7] bg-[#f3f5f7] text-[#0b0c0e] hover:bg-[#f3f5f7]/85'
    : 'border-[#f3f5f7]/35 bg-transparent text-[#f3f5f7] hover:border-[#f3f5f7] hover:bg-[#f3f5f7] hover:text-[#0b0c0e]'
  const className = `inline-flex h-[28px] items-center gap-2 rounded-[1px] border px-3 text-[12.5px] font-medium ${look}`
  if (!live) return <span className={className}>{children}</span>
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      className={`${className} cursor-default outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#f3f5f7]/80`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function RunGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" width={10} height={10} fill="currentColor">
      <path d="M2.5 1.5v9l8-4.5z" />
    </svg>
  )
}
