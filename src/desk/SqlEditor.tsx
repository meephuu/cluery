import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { SQLite, sql } from '@codemirror/lang-sql'
import {
  HighlightStyle,
  bracketMatching,
  syntaxHighlighting,
  syntaxTree,
} from '@codemirror/language'
import { Compartment, EditorState, Prec } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder,
} from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import { useEffect, useRef } from 'react'
import { columnsInScope } from './completion'

/** Table name → column names, for autocomplete. */
export type CompletionSchema = Record<string, string[]>

/** The terminal's colours: soft white with the hologram's violet and amber, never neon. */
const theme = EditorView.theme(
  {
    '&': {
      height: '100%',
      color: '#f3f5f7',
      backgroundColor: 'transparent',
      fontSize: '13px',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      lineHeight: '1.6',
      scrollbarWidth: 'thin',
      scrollbarColor: 'rgba(243,245,247,0.22) transparent',
    },
    '.cm-content': { padding: '10px 0', caretColor: '#f3f5f7' },
    '.cm-line': { padding: '0 14px 0 10px' },
    '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid #f3f5f7' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
      { backgroundColor: 'rgba(243,245,247,0.18)' },
    '.cm-activeLine': { backgroundColor: 'rgba(243,245,247,0.035)' },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      color: 'rgba(243,245,247,0.28)',
      border: 'none',
      borderRight: '1px solid rgba(243,245,247,0.08)',
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '34px' },
    '.cm-placeholder': { color: 'rgba(243,245,247,0.35)' },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(180,168,245,0.18)',
      outline: '1px solid rgba(180,168,245,0.5)',
    },
    '.cm-tooltip': {
      backgroundColor: '#16181b',
      border: '1px solid rgba(243,245,247,0.22)',
      borderRadius: '2px',
      boxShadow: '0 10px 24px rgba(0,0,0,0.5)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
      fontFamily: 'var(--font-mono)',
      fontSize: '12.5px',
      maxHeight: '13em',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '2px 10px 2px 6px' },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: '#f3f5f7',
      color: '#0b0c0e',
    },
    '.cm-completionDetail': { color: 'rgba(243,245,247,0.45)', fontStyle: 'normal' },
    '.cm-completionIcon': { opacity: '0.55' },
    '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: '700' },
  },
  { dark: true },
)

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: '#b4a8f5' },
  { tag: [t.string, t.special(t.string)], color: '#f2c27b' },
  { tag: [t.number, t.bool, t.null], color: '#f2b3a6' },
  { tag: [t.typeName, t.standard(t.name)], color: '#c9c1f8' },
  {
    tag: [t.comment, t.lineComment, t.blockComment],
    color: 'rgba(243,245,247,0.42)',
    fontStyle: 'italic',
  },
  { tag: [t.punctuation, t.operator, t.bracket], color: 'rgba(243,245,247,0.7)' },
])

/** Bare column names from the tables the statement names, alongside the dialect's own suggestions. */
const scopedColumns =
  (schema: CompletionSchema) =>
  (ctx: CompletionContext): CompletionResult | null => {
    const word = ctx.matchBefore(/[A-Za-z_][\w$]*/) ?? { from: ctx.pos, to: ctx.pos }
    if (word.from === word.to && !ctx.explicit) return null
    // After "table." the dialect offers that table's columns.
    if (ctx.state.sliceDoc(word.from - 1, word.from) === '.') return null
    const node = syntaxTree(ctx.state).resolveInner(ctx.pos, -1)
    if (/String|Comment|QuotedIdentifier/.test(node.name)) return null
    const columns = columnsInScope(ctx.state.doc.toString(), word.from, ctx.pos, schema)
    if (columns.length === 0) return null
    return {
      from: word.from,
      options: columns.map(({ column, tables }) => ({
        label: column,
        type: 'property',
        detail: tables.join(', '),
        boost: 1,
      })),
      validFor: /^[A-Za-z_][\w$]*$/,
    }
  }

const language = (schema: CompletionSchema) => {
  const support = sql({ dialect: SQLite, schema, upperCaseKeywords: true })
  return [support, support.language.data.of({ autocomplete: scopedColumns(schema) })]
}

/** Suggestions pop up as you type when on; Ctrl+Space asks for them either way. */
const suggest = (on: boolean) => autocompletion({ icons: false, activateOnTyping: on })

/**
 * The Query Terminal's SQL editor: CodeMirror with SQLite highlighting, autocomplete from the tables on
 * file, and Ctrl/Cmd+Enter to run. It owns its text while it's open and reports every change.
 */
export default function SqlEditor({
  value,
  schema,
  suggestions,
  label,
  onChange,
  onRun,
  onHistory,
}: {
  /** The text. The editor follows it when it changes from outside (a query picked from history). */
  value: string
  schema: CompletionSchema
  /** Suggest names while typing. */
  suggestions: boolean
  label: string
  onChange: (text: string) => void
  /** Ctrl/Cmd+Enter, with the editor's text. */
  onRun: (text: string) => void
  /** Alt+Up (-1, older) and Alt+Down (1, newer) step through the query history. */
  onHistory: (step: -1 | 1) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const lang = useRef(new Compartment())
  const completion = useRef(new Compartment())
  // The latest callbacks, so the editor never has to be rebuilt for them.
  const handlers = useRef({ onChange, onRun, onHistory })
  useEffect(() => {
    handlers.current = { onChange, onRun, onHistory }
  })

  useEffect(() => {
    const run = (editor: EditorView) => {
      handlers.current.onRun(editor.state.doc.toString())
      return true
    }
    const step = (dir: -1 | 1) => {
      handlers.current.onHistory(dir)
      return true
    }
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          // Alt+Up/Down step through the history in place of moving lines.
          Prec.highest(
            keymap.of([
              { key: 'Mod-Enter', run },
              { key: 'Alt-ArrowUp', run: () => step(-1) },
              { key: 'Alt-ArrowDown', run: () => step(1) },
            ]),
          ),
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          bracketMatching(),
          closeBrackets(),
          completion.current.of(suggest(suggestions)),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...completionKeymap,
          ]),
          lang.current.of(language(schema)),
          syntaxHighlighting(highlight),
          theme,
          placeholder('SELECT … FROM …'),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString())
          }),
        ],
      }),
    })
    view.current = editor
    // Opening the terminal puts the keyboard in the editor, after the window has taken focus.
    const frame = requestAnimationFrame(() => {
      editor.focus()
      editor.dispatch({ selection: { anchor: editor.state.doc.length } })
    })
    return () => {
      cancelAnimationFrame(frame)
      editor.destroy()
      view.current = null
    }
    // Built once; the text is the editor's own from here on, and the schema is swapped in below.
  }, []) // oxlint-disable-line react-hooks/exhaustive-deps

  // New tables on file: new names to complete.
  useEffect(() => {
    view.current?.dispatch({ effects: lang.current.reconfigure(language(schema)) })
  }, [schema])

  useEffect(() => {
    view.current?.dispatch({ effects: completion.current.reconfigure(suggest(suggestions)) })
  }, [suggestions])

  // A query put in from outside (from the history) replaces the text, ready to edit or run.
  useEffect(() => {
    const editor = view.current
    if (!editor || editor.state.doc.toString() === value) return
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
      selection: { anchor: value.length },
    })
    editor.focus()
  }, [value])

  return <div ref={host} className="h-full min-h-0 select-text" />
}
