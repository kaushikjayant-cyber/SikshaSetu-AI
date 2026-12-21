import { useId, useState } from 'react'
import { Icon } from '../ui'
import { suggestedPrompts } from './format'

const MAX = 500

// row: one line that scrolls sideways instead of wrapping (keeps the chat area tall).
export function PromptChips({ chapter, onPick, disabled, className = '', row = false }) {
  const layout = row ? 'flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'flex-wrap'
  return (
    <div className={`flex gap-2 ${layout} ${className}`} role="group" aria-label="Suggested questions">
      {suggestedPrompts(chapter?.title).map((p) => (
        <button key={p.label} type="button" disabled={disabled} onClick={() => onPick(p.question)}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${row ? '' : 'sm:text-sm'}`}>
          <Icon name="sparkle" className="h-3.5 w-3.5 text-brand-500" />{p.label}
        </button>
      ))}
    </div>
  )
}

// Question box: Enter sends, Shift+Enter adds a new line, 500 characters max.
export default function ChatComposer({ chat, chapter, inputRef, showChips = true, compact = false, chipsRow = false }) {
  const [text, setText] = useState('')
  const id = useId()
  const disabled = !chapter?.id
  const tooShort = text.trim().length < 2

  async function send(q = text) {
    if (chat.busy || disabled || q.trim().length < 2) return
    if (q === text) setText('')
    await chat.ask(q, chapter)
    inputRef?.current?.focus()
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className={`space-y-2.5 border-t border-slate-200 bg-slate-50/80 ${compact || chipsRow ? 'p-3' : 'p-4'}`}>
      {showChips && <PromptChips chapter={chapter} onPick={(q) => send(q)} disabled={chat.busy || disabled} row={chipsRow} />}
      <form onSubmit={(e) => { e.preventDefault(); send() }} className="flex items-end gap-2">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={id} className="sr-only">Your question{chapter?.title ? ` about ${chapter.title}` : ''}</label>
          <textarea id={id} ref={inputRef} value={text} rows={2} maxLength={MAX}
            onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} disabled={disabled}
            aria-describedby={`${id}-hint`}
            placeholder={disabled ? 'Choose a chapter first…' : `Ask about ${chapter.title}…`}
            className="block max-h-40 min-h-[3rem] w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-14 text-[15px] text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-100" />
          <span className={`pointer-events-none absolute bottom-2 right-3 text-[11px] tabular-nums ${text.length > MAX - 50 ? 'text-amber-700' : 'text-slate-400'}`} aria-hidden="true">
            {text.length}/{MAX}
          </span>
        </div>
        <button type="submit" disabled={chat.busy || disabled || tooShort} aria-label={chat.busy ? 'Thinking' : 'Send question'}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:px-5">
          {!compact && <span className="hidden sm:inline" aria-hidden="true">{chat.busy ? 'Thinking…' : 'Send'}</span>}
          <Icon name="send" className="h-4 w-4" />
        </button>
      </form>
      <p id={`${id}-hint`} className="sr-only">Enter to send, Shift+Enter for a new line, up to {MAX} characters.</p>
    </div>
  )
}
