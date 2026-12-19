import { h } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { EditorState, RangeSetBuilder, StateEffect, StateField, Annotation } from '@codemirror/state'
import {
  EditorView,
  lineNumbers,
  keymap,
  Decoration,
  highlightSpecialChars,
  drawSelection,
} from '@codemirror/view'
import {
  history,
  defaultKeymap,
  historyKeymap,
  undo,
  redo,
  undoDepth,
  redoDepth,
  indentWithTab,
  isolateHistory,
} from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'

const token =
  /#[^\n]*|"[^"]*"|'[^']*'|\$[\w.]+|(?:^|(?<=[\s=,]))[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\b|[a-z_][\w.]*|[=\\]/gi
const selected = StateEffect.define()
const ignore = Annotation.define()
function colors(doc, range) {
  const b = new RangeSetBuilder()
  for (let i = 1; i <= doc.lines; i++) {
    const { from, text } = doc.line(i)
    if (range[2]?.has(i)) b.add(from, from, Decoration.line({ class: 'flagged' }))
    if (i >= range[0] && i <= range[1]) b.add(from, from, Decoration.line({ class: 'picked' }))
    const first = text.search(/\S/)
    for (const m of text.matchAll(token)) {
      const v = m[0],
        rest = text.slice(m.index + v.length)
      const kind =
        v[0] === '#'
          ? 'comment'
          : /^["']/.test(v)
            ? 'quote'
            : /^[-+\d.]/.test(v)
              ? 'num'
              : /^[=\\]/.test(v)
                ? 'sym'
                : /^\s*=/.test(rest)
                  ? 'key'
                  : m.index === first
                    ? 'cmd'
                    : v[0] === '$'
                      ? 'var'
                      : 'value'
      b.add(from + m.index, from + m.index + v.length, Decoration.mark({ class: 'syn-' + kind }))
    }
  }
  return b.finish()
}
const highlight = StateField.define({
  create(state) {
    return { range: [], d: colors(state.doc, []) }
  },
  update(last, tr) {
    const range = tr.effects.find((e) => e.is(selected))?.value || last.range
    return tr.docChanged || range !== last.range ? { range, d: colors(tr.newDoc, range) } : last
  },
  provide: (f) => EditorView.decorations.from(f, (x) => x.d),
})

export function Editor({ api, code, step, marks, onChange, onCursor, onSave, onStatus }) {
  const root = useRef(),
    callbacks = useRef()
  callbacks.current = { onChange, onCursor, onSave, onStatus }
  useLayoutEffect(() => {
    const status = (state) => {
      const head = state.selection.main.head,
        line = state.doc.lineAt(head)
      callbacks.current.onStatus({
        line: line.number,
        col: head - line.from + 1,
        undo: undoDepth(state),
        redo: redoDepth(state),
      })
    }
    const view = new EditorView({
      parent: root.current,
      state: EditorState.create({
        doc: code,
        extensions: [
          lineNumbers(),
          EditorView.lineWrapping,
          history(),
          highlight,
          drawSelection(),
          highlightSpecialChars(),
          highlightSelectionMatches(),
          EditorView.contentAttributes.of({
            'aria-label': 'Victory Process 코드',
            spellcheck: 'false',
            autocapitalize: 'off',
            autocorrect: 'off',
          }),
          keymap.of([
            {
              key: 'Mod-s',
              run: () => {
                callbacks.current.onSave()
                return true
              },
            },
            ...searchKeymap,
            ...historyKeymap,
            ...defaultKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged && !u.selectionSet) return
            const c = callbacks.current
            if (u.docChanged) c.onChange(u.state.doc.toString())
            if (!u.transactions.some((t) => t.annotation(ignore))) {
              const n = u.state.doc.lineAt(u.state.selection.main.head).number
              c.onCursor(n, u.state.doc.toString())
            }
            status(u.state)
          }),
        ],
      }),
    })
    api.current = {
      undo: () => undo(view),
      redo: () => redo(view),
      edit(changes) {
        view.dispatch({ changes, annotations: [ignore.of(true), isolateHistory.of('full')] })
      },
      load(text) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: text },
          selection: { anchor: 0 },
          annotations: [ignore.of(true), isolateHistory.of('full')],
        })
        view.scrollDOM.scrollTop = 0
        view.scrollDOM.scrollLeft = 0
      },
      reveal(step) {
        if (!step) return
        const pos = Math.min(step.start, view.state.doc.length)
        view.dispatch({
          selection: { anchor: pos },
          effects: EditorView.scrollIntoView(pos, { y: 'nearest', yMargin: 38 }),
          annotations: ignore.of(true),
        })
      },
      highlight(s, marks) {
        view.dispatch({ effects: selected.of([s?.first, s?.last, new Set(marks)]) })
      },
      measure() {
        view.requestMeasure()
      },
      focus() {
        view.focus()
      },
    }
    status(view.state)
    return () => view.destroy()
  }, [])
  useLayoutEffect(() => {
    api.current?.highlight(step, marks)
  }, [step?.first, step?.last, marks])
  return <div ref={root} class="code-area" />
}
