import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useInvestigation, type Investigation } from '../investigation/investigation'
import { SqlError, type QueryResult, type SqlErrorKind } from '../sql'
import { useQueryHistory, useTerminalStore } from '../state/terminal'
import { completionSchema } from './completion'
import type { DesktopState } from './desktopState'
import { ResultGrid } from './ResultGrid'
import { voiceError, type MissingTable, type VoiceContext } from './sqlVoice'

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
  const { bundle, requests, sql, isLocked, countQuery, checkResult } = useInvestigation()
  const { queryText, setQueryText, queryRun, setQueryRun } = state
  const schema = useMemo(() => completionSchema(bundle, requests), [bundle, requests])
  const voice = useMemo<VoiceContext>(
    () => ({ schema, missing: missingTables(bundle, requests, isLocked) }),
    [schema, bundle, requests, isLocked],
  )
  const suggestions = useTerminalStore((s) => s.suggestions)
  const setSuggestions = useTerminalStore((s) => s.setSuggestions)
  const remember = useTerminalStore((s) => s.remember)
  const history = useQueryHistory(bundle?.id)
  const [historyOpen, setHistoryOpen] = useState(false)
  /** Where Alt+Up/Down has got to in the history (-1: the player's own text, kept as `draft`). */
  const step = useRef({ index: -1, draft: '' })
  /** Only the latest run may show its result. */
  const latest = useRef(0)

  const edit = useCallback(
    (text: string) => {
      const s = step.current
      if (s.index >= 0 && text !== history[s.index]) s.index = -1
      setQueryText(text)
    },
    [history, setQueryText],
  )

  const stepHistory = useCallback(
    (dir: -1 | 1) => {
      const s = step.current
      // Skip an entry that's already in the editor, such as the query just run.
      let next = s.index - dir
      while (next >= 0 && next < history.length && history[next] === queryText.trim()) next -= dir
      if (next < -1 || next >= history.length) return
      if (s.index === -1) s.draft = queryText
      s.index = next
      setQueryText(next === -1 ? s.draft : history[next]!)
    },
    [history, queryText, setQueryText],
  )

  const pick = useCallback(
    (text: string) => {
      step.current.index = -1
      setHistoryOpen(false)
      setQueryText(text)
    },
    [setQueryText],
  )

  const run = useCallback(
    (text: string) => {
      if (!text.trim()) return
      if (bundle) remember(bundle.id, text)
      countQuery()
      step.current.index = -1
      const id = ++latest.current
      setQueryRun({ status: 'running' })
      sql()
        .query(text)
        .then((result) => {
          checkResult(result, text)
          if (id === latest.current) setQueryRun({ status: 'done', result })
        })
        .catch((error: unknown) => {
          if (id !== latest.current) return
          const kind: SqlErrorKind = error instanceof SqlError ? error.kind : 'engine'
          const message = error instanceof Error ? error.message : String(error)
          setQueryRun({ status: 'failed', kind, message })
        })
    },
    [sql, setQueryRun, bundle, remember, countQuery, checkResult],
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
          Open the case file on the desk, then question its records here.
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
        <span className="relative ml-auto">
          <Control
            live={live}
            label="Query history"
            title="Queries you've run on this case. Alt+↑ and Alt+↓ step through them in the editor."
            expanded={historyOpen}
            onClick={() => setHistoryOpen((open) => !open)}
          >
            History
            <span className="font-mono text-[11px] opacity-60">{history.length}</span>
          </Control>
          {live && historyOpen && (
            <HistoryMenu entries={history} onPick={pick} onClose={() => setHistoryOpen(false)} />
          )}
        </span>
        <Control
          live={live}
          label="Suggestions"
          title="Suggest table and column names as you type. Ctrl+Space asks for them either way."
          pressed={suggestions}
          onClick={() => setSuggestions(!suggestions)}
        >
          Suggestions
          <span
            className={`font-mono text-[10.5px] tracking-[0.08em] ${suggestions ? 'text-[#b4a8f5]' : 'opacity-50'}`}
          >
            {suggestions ? 'ON' : 'OFF'}
          </span>
        </Control>
        <span>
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
            fallback={
              <PlainEditor value={queryText} onChange={edit} onRun={run} onHistory={stepHistory} />
            }
          >
            <Suspense fallback={picture}>
              <SqlEditor
                value={queryText}
                schema={schema}
                suggestions={suggestions}
                label="SQL query"
                onChange={edit}
                onRun={run}
                onHistory={stepHistory}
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
        <Results run={queryRun} voice={voice} />
      </section>
    </div>
  )
}

/** The case's tables that aren't in the database yet, and why, so an error can say where to get them. */
function missingTables(
  bundle: Investigation['bundle'],
  requests: Investigation['requests'],
  isLocked: Investigation['isLocked'],
): Record<string, MissingTable> {
  const missing: Record<string, MissingTable> = {}
  for (const source of bundle?.sources ?? []) {
    for (const { name } of source.tables) {
      const request = requests[name]
      if (request?.status === 'received') continue
      missing[name] = isLocked(source)
        ? 'locked'
        : request?.status === 'filing'
          ? 'filing'
          : 'unrequested'
    }
  }
  return missing
}

function Results({ run, voice }: { run: DesktopState['queryRun']; voice: VoiceContext }) {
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
    const error = voiceError(run.kind, run.message, voice)
    return (
      <div role="alert" className="border-l-2 border-[#f29a8a] bg-[#f29a8a]/[0.07] px-3 py-2.5">
        <p className="m-0 font-mono text-[10.5px] tracking-[0.14em] text-[#f29a8a]">
          {error.heading}
        </p>
        <p className="m-0 mt-1.5 text-[14px] leading-[1.45] text-[#f3f5f7]">{error.line}</p>
        <p className="m-0 mt-1.5 font-mono text-[12px] leading-[1.5] whitespace-pre-wrap text-[#f3f5f7]/60">
          {error.detail}
        </p>
        {error.suggestions.length > 0 && (
          <p className="m-0 mt-1.5 font-mono text-[12px] text-[#f3f5f7]/75">
            Did you mean{' '}
            {error.suggestions.map((name, i) => (
              <span key={name}>
                {i > 0 && (i === error.suggestions.length - 1 ? ' or ' : ', ')}
                <span className="text-[#f2c27b]">{name}</span>
              </span>
            ))}
            ?
          </p>
        )}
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
  onHistory,
}: {
  value: string
  onChange: (text: string) => void
  onRun: (text: string) => void
  onHistory: (step: -1 | 1) => void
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
        } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault()
          onHistory(e.key === 'ArrowUp' ? -1 : 1)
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
  pressed,
  expanded,
  onClick,
  children,
}: {
  live: boolean
  primary?: boolean
  label: string
  title?: string
  /** A switch: on or off. */
  pressed?: boolean
  /** Opens a menu: whether it's open. */
  expanded?: boolean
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
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : 'menu'}
      className={`${className} cursor-default outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#f3f5f7]/80`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** The case's past queries, newest first. Picking one puts it in the editor. */
function HistoryMenu({
  entries,
  onPick,
  onClose,
}: {
  entries: string[]
  onPick: (text: string) => void
  onClose: () => void
}) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
    // A press anywhere else closes it; the History button toggles it itself.
    const away = (e: PointerEvent) => {
      const target = e.target as Node
      if (!box.current?.parentElement?.contains(target)) onClose()
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [onClose])

  const move = (e: KeyboardEvent) => {
    const items = [...(box.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => items[(i + items.length) % items.length]?.focus()
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
      box.current?.parentElement?.querySelector<HTMLElement>('button')?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      go(at + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      go(at - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      go(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      go(-1)
    }
  }

  return (
    <div
      ref={box}
      role="menu"
      aria-label="Query history"
      onKeyDown={move}
      className="absolute top-[34px] right-0 z-20 w-[440px] border border-[#f3f5f7]/22 bg-[#16181b] py-1 shadow-[0_10px_24px_rgba(0,0,0,0.5)]"
    >
      {entries.length === 0 ? (
        <p className="m-0 px-3 py-2 font-mono text-[12px] text-[#f3f5f7]/45">
          Nothing run on this case yet.
        </p>
      ) : (
        <div className="max-h-[260px] overflow-y-auto [scrollbar-color:rgba(243,245,247,0.22)_transparent] [scrollbar-width:thin]">
          {entries.map((text) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              title={text}
              className="block w-full cursor-default truncate border-0 bg-transparent px-3 py-1.5 text-left font-mono text-[12px] text-[#f3f5f7]/85 outline-none hover:bg-[#f3f5f7]/[0.08] focus-visible:bg-[#f3f5f7] focus-visible:text-[#0b0c0e]"
              onClick={() => onPick(text)}
            >
              {text.replace(/\s+/g, ' ')}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function RunGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" width={10} height={10} fill="currentColor">
      <path d="M2.5 1.5v9l8-4.5z" />
    </svg>
  )
}
